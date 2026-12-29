"""Pruebas unitarias para la lectura y normalización de inventarios Excel."""

import ast
import io
import math
import zipfile
import re
import unicodedata
import unittest
import xml.etree.ElementTree as ET
from decimal import Decimal, InvalidOperation
from pathlib import Path


def cargar_helpers():
    fuente = Path("routes/inventario.py").read_text(encoding="utf-8")
    arbol = ast.parse(fuente)
    nombres = {
        "_normalizar_encabezado_excel_inventario",
        "_normalizar_codigo_excel_inventario",
        "_validar_encabezados_excel_inventario",
        "_ubicar_encabezados_excel_inventario",
        "_convertir_cantidad_excel_inventario",
        "_extraer_valor_celda_xml_inventario",
        "_leer_filas_xml_inventario",
        "_leer_filas_archivo_inventario",
    }
    funciones = [
        nodo for nodo in arbol.body
        if isinstance(nodo, (ast.FunctionDef, ast.AsyncFunctionDef))
        and nodo.name in nombres
    ]
    espacio = {
        "re": re,
        "unicodedata": unicodedata,
        "ET": ET,
        "io": io,
        "zipfile": zipfile,
        "math": math,
        "Decimal": Decimal,
        "InvalidOperation": InvalidOperation,
    }
    modulo = ast.Module(body=funciones, type_ignores=[])
    exec(compile(modulo, "routes/inventario.py", "exec"), espacio)
    return espacio


class InventarioExcelParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.helpers = cargar_helpers()

    def test_normaliza_encabezados_sin_depender_de_mayusculas_acentos_o_espacios(self):
        normalizar = self.helpers["_normalizar_encabezado_excel_inventario"]
        self.assertEqual(normalizar(" CÓDIGO "), "codigo")
        self.assertEqual(normalizar("CANTIDAD"), "cantidad")
        self.assertEqual(normalizar(" Cantidad "), "cantidad")


    def test_rechaza_encabezados_obligatorios_duplicados(self):
        validar = self.helpers["_validar_encabezados_excel_inventario"]
        with self.assertRaises(ValueError):
            validar(["codigo", "Código", "cantidad"])

    def test_preserva_ceros_iniciales_y_completa_codigos_numericos(self):
        normalizar = self.helpers["_normalizar_codigo_excel_inventario"]
        self.assertEqual(normalizar("001245"), "001245")
        self.assertEqual(normalizar(1245), "001245")
        self.assertEqual(normalizar("1245.0"), "001245")
        self.assertEqual(normalizar("0012345"), "0012345")

    def test_acepta_cantidades_decimales_con_coma(self):
        convertir = self.helpers["_convertir_cantidad_excel_inventario"]
        self.assertEqual(convertir("12,375", 2), 12.375)
        self.assertEqual(convertir(8, 3), 8.0)

    def test_cantidad_vacia_o_ausente_se_interpreta_como_cero(self):
        convertir = self.helpers["_convertir_cantidad_excel_inventario"]
        self.assertEqual(convertir("", 2), 0.0)
        self.assertEqual(convertir(None, 3), 0.0)

    def test_rechaza_cantidades_negativas_o_con_mas_de_tres_decimales(self):
        convertir = self.helpers["_convertir_cantidad_excel_inventario"]
        with self.assertRaises(ValueError):
            convertir("-1", 2)
        with self.assertRaises(ValueError):
            convertir("1.2345", 3)

    def test_xml_spreadsheetml_respeta_el_orden_real_de_las_columnas(self):
        leer = self.helpers["_leer_filas_xml_inventario"]
        contenido = """<?xml version="1.0"?>
        <Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
          <Worksheet><Table>
            <Row>
              <Cell><Data ss:Type="String">cantidad</Data></Cell>
              <Cell><Data ss:Type="String">CÓDIGO</Data></Cell>
            </Row>
            <Row>
              <Cell><Data ss:Type="Number">12</Data></Cell>
              <Cell><Data ss:Type="String">001245</Data></Cell>
            </Row>
          </Table></Worksheet>
        </Workbook>""".encode("utf-8")
        filas = leer(contenido)
        self.assertEqual(filas[0]["cantidad"], "12")
        self.assertEqual(filas[0]["CÓDIGO"], "001245")

    def test_xml_spreadsheetml_localiza_encabezados_debajo_de_titulo(self):
        leer = self.helpers["_leer_filas_xml_inventario"]
        contenido = """<?xml version="1.0"?>
        <Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
          <Worksheet><Table>
            <Row><Cell><Data>Reporte de inventario</Data></Cell></Row>
            <Row><Cell><Data>Generado por sistema</Data></Cell></Row>
            <Row>
              <Cell><Data>CÓDIGO</Data></Cell>
              <Cell><Data>Cantidad</Data></Cell>
            </Row>
            <Row>
              <Cell><Data>001250</Data></Cell>
              <Cell><Data>4</Data></Cell>
            </Row>
          </Table></Worksheet>
        </Workbook>""".encode("utf-8")
        filas = leer(contenido)
        self.assertEqual(len(filas), 1)
        self.assertEqual(filas[0]["CÓDIGO"], "001250")
        self.assertEqual(filas[0]["Cantidad"], "4")



    def test_xlsx_detecta_encabezados_con_columnas_invertidas(self):
        from openpyxl import Workbook

        libro = Workbook()
        hoja = libro.active
        hoja.append(["Cantidad", " CÓDIGO "])
        hoja.append([9, "001247"])
        archivo = io.BytesIO()
        libro.save(archivo)

        leer = self.helpers["_leer_filas_archivo_inventario"]
        filas = leer("inventario.xlsx", archivo.getvalue())
        self.assertEqual(filas[0]["Cantidad"], 9)
        self.assertEqual(filas[0]["CÓDIGO"], "001247")

    def test_xlsx_acepta_archivo_con_solo_columna_codigo(self):
        from openpyxl import Workbook

        libro = Workbook()
        hoja = libro.active
        hoja.append(["Código"])
        hoja.append(["001248"])
        archivo = io.BytesIO()
        libro.save(archivo)

        leer = self.helpers["_leer_filas_archivo_inventario"]
        filas = leer("inventario.xlsx", archivo.getvalue())
        self.assertEqual(filas[0]["Código"], "001248")
        self.assertNotIn("Cantidad", filas[0])

    def test_xlsx_localiza_encabezados_en_tercera_fila(self):
        from openpyxl import Workbook

        libro = Workbook()
        hoja = libro.active
        hoja.append(["Reporte de inventario"])
        hoja.append(["Generado por sistema", None])
        hoja.append(["Código", "Cantidad"])
        hoja.append(["001249", 5])
        archivo = io.BytesIO()
        libro.save(archivo)

        leer = self.helpers["_leer_filas_archivo_inventario"]
        filas = leer("inventario.xlsx", archivo.getvalue())
        self.assertEqual(len(filas), 1)
        self.assertEqual(filas[0]["Código"], "001249")
        self.assertEqual(filas[0]["Cantidad"], 5)

    def test_xlsx_sin_encabezado_codigo_muestra_error_claro(self):
        from openpyxl import Workbook

        libro = Workbook()
        hoja = libro.active
        hoja.append(["Reporte"])
        hoja.append(["Inventario general"])
        archivo = io.BytesIO()
        libro.save(archivo)

        leer = self.helpers["_leer_filas_archivo_inventario"]
        with self.assertRaisesRegex(ValueError, "No se encontró el encabezado obligatorio codigo"):
            leer("inventario.xlsx", archivo.getvalue())

    def test_xml_con_registros_producto_usa_los_nombres_de_sus_campos(self):
        leer = self.helpers["_leer_filas_xml_inventario"]
        contenido = b"""<productos>
          <producto><cantidad>7</cantidad><codigo>001246</codigo></producto>
        </productos>"""
        filas = leer(contenido)
        self.assertEqual(filas[0]["cantidad"], "7")
        self.assertEqual(filas[0]["codigo"], "001246")

    def test_xml_con_declaraciones_de_entidades_es_rechazado(self):
        leer = self.helpers["_leer_filas_xml_inventario"]
        with self.assertRaises(ValueError):
            leer(b'<!DOCTYPE x [<!ENTITY test "bad">]><x/>')


if __name__ == "__main__":
    unittest.main()
