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
