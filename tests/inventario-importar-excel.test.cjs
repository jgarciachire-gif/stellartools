const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync(
    'static/js/inventario/inventario-importar-excel.js',
    'utf8'
);
const template = fs.readFileSync(
    'templates/componentes/inventario_importar_excel.html',
    'utf8'
);
const inventoryTemplate = fs.readFileSync(
    'templates/inventario_nuevo.html',
    'utf8'
);

test('el controlador de importación Excel tiene sintaxis JavaScript válida', () => {
    assert.doesNotThrow(() => new vm.Script(script));
});

test('la ventana admite XML, XLS y XLSX y bloquea importar inicialmente', () => {
    assert.match(template, /accept="[^"]*\.xml[^"]*\.xls[^"]*\.xlsx/);
    assert.match(template, /id="btn-procesar-excel-inventario" disabled/);
});

test('la importación Excel está disponible en escritorio y móvil solo desde el documento', () => {
    assert.match(inventoryTemplate, /id="btn-importar-excel-escritorio"/);
    assert.match(inventoryTemplate, /id="btn-importar-excel-movil"/);
    assert.match(inventoryTemplate, /inventario_importar_excel\.html/);
});

test('el controlador bloquea el selector durante el procesamiento y reutiliza el catálogo', () => {
    assert.match(script, /archivo\.disabled = bloqueado/);
    assert.match(script, /PRODUCTO NO ENCONTRADO/);
    assert.match(script, /window\.agregarFilaInventario/);
    assert.match(script, /obtenerUbicacionInventarioActiva/);
});


test('el selector de unidades aparece al elegir archivo y Emp. es la opción predeterminada', () => {
    assert.match(template, /id="opciones-unidad-excel-inventario" class="hidden/);
    assert.match(template, /name="unidad-fuente-excel-inventario" value="empaques" checked/);
    assert.match(template, /name="unidad-fuente-excel-inventario" value="unidades"/);
    assert.match(template, /Las unidades se transformarán a Empaques según el PRE establecido/);
    assert.match(script, /opcionesUnidad\?\.classList\.toggle\('hidden', !seleccionado\)/);
});

test('al importar en Und. convierte a empaques completos usando el PRE', () => {
    assert.match(script, /Math\.floor\(Number\(producto\.cantidad\) \/ Number\(producto\.pre\)\)/);
    assert.match(script, /No se pueden convertir las unidades a empaques porque falta un PRE válido/);
});

test('las cantidades cero no requieren PRE para importar en Und.', () => {
    assert.match(script, /return cantidad > 0 && \(!Number\.isInteger\(pre\) \|\| pre <= 0\)/);
    assert.match(script, /cantidad === 0\s*\?\s*0/);
});

test('el backend exige codigo, pero admite que cantidad no exista', () => {
    const route = fs.readFileSync('routes/inventario.py', 'utf8');
    assert.match(route, /if "codigo" not in columnas:/);
    assert.match(route, /if "cantidad" in columnas else None/);
    assert.match(route, /if valor is None or str\(valor\)\.strip\(\) == "":\s*return 0\.0/);
});

test('el catálogo devuelve unidad_manejo como PRE para la conversión', () => {
    const route = fs.readFileSync('routes/inventario.py', 'utf8');
    assert.match(route, /select\("codigo_st, descripcion, unidad_manejo"\)/);
    assert.match(route, /"pre": producto\.get\("unidad_manejo"\)/);
});

test('al completar la importación cierra el modal y notifica la cantidad agregada', () => {
    assert.match(script, /cerrarModal\(\);\s*\n\s*if \(typeof window\.mostrarNotificacionInventario/);
    assert.match(script, /Importación completada: ' \+ resumen\.agregados/);
});

test('el modal no repite el nombre del archivo y aclara la unidad seleccionada', () => {
    assert.match(template, /id="aviso-empaques-excel-inventario"[^>]*>\s*Todas las cantidades se consideran empaques\./);
    assert.match(script, /avisoEmpaques\?\.classList\.toggle\('hidden', usaUnidades\)/);
    assert.doesNotMatch(script, /mostrarEstado\('Archivo seleccionado: '/);
});
