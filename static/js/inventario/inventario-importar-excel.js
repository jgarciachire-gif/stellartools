(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const MAX_BYTES = 5 * 1024 * 1024;
    const modal = $('modal-importar-excel-inventario');
    const archivo = $('archivo-excel-inventario');
    const botonImportar = $('btn-procesar-excel-inventario');
    const botonCancelar = $('btn-cancelar-excel-inventario');
    const estado = $('estado-importar-excel-inventario');
    const opcionesUnidad = $('opciones-unidad-excel-inventario');
    const avisoUnidad = $('aviso-unidad-excel-inventario');
    const avisoEmpaques = $('aviso-empaques-excel-inventario');

    if (!modal || !archivo || !botonImportar) return;

    let procesando = false;

    function normalizarCodigo(valor) {
        const codigo = String(valor ?? '').trim();
        return /^\d+$/.test(codigo) ? codigo.padStart(6, '0') : codigo;
    }

    function mostrarEstado(mensaje, tipo = 'info') {
        estado.textContent = mensaje;
        estado.className = 'rounded-xl border px-3 py-3 text-xs leading-5 ' +
            (tipo === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : tipo === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600');
        estado.classList.remove('hidden');
    }

    function actualizarControles(bloqueado) {
        procesando = bloqueado;
        archivo.disabled = bloqueado;
        botonCancelar.disabled = bloqueado;
        botonImportar.disabled = bloqueado || !archivo.files?.length;
        botonImportar.innerHTML = bloqueado
            ? '<i class="fa-solid fa-circle-notch animate-spin" aria-hidden="true"></i><span>Importando...</span>'
            : '<i class="fa-solid fa-file-import" aria-hidden="true"></i><span>Importar</span>';
    }

    function obtenerUnidadFuente() {
        return modal.querySelector('input[name="unidad-fuente-excel-inventario"]:checked')?.value || 'empaques';
    }

    function actualizarAvisoUnidad() {
        const usaUnidades = obtenerUnidadFuente() === 'unidades';
        avisoUnidad?.classList.toggle('hidden', !usaUnidades);
        avisoEmpaques?.classList.toggle('hidden', usaUnidades);
    }

    function resetearUnidadFuente() {
        const opcionEmpaques = modal.querySelector('input[name="unidad-fuente-excel-inventario"][value="empaques"]');
        if (opcionEmpaques) opcionEmpaques.checked = true;
        opcionesUnidad?.classList.add('hidden');
        actualizarAvisoUnidad();
    }

    function convertirProductosAEmpaques(productos) {
        const sinPreValido = productos.filter(producto => {
            const cantidad = Number(producto.cantidad);
            const pre = Number(producto.pre);
            // Una cantidad cero no necesita PRE para convertirse a cero empaques.
            return cantidad > 0 && (!Number.isInteger(pre) || pre <= 0);
        });

        if (sinPreValido.length) {
            const codigos = sinPreValido.slice(0, 5).map(producto => producto.codigo).join(', ');
            const restantes = sinPreValido.length > 5 ? ' y otros' : '';
            throw new Error(
                'No se pueden convertir las unidades a empaques porque falta un PRE válido en el catálogo para: ' +
                codigos + restantes + '. Cambia a Emp. o completa el PRE de esos productos.'
            );
        }

        return productos.map(producto => {
            const cantidad = Number(producto.cantidad);
            return {
                ...producto,
                // Cero permanece en cero; las cantidades positivas se convierten a empaques completos.
                cantidad: cantidad === 0
                    ? 0
                    : Math.floor(cantidad / Number(producto.pre))
            };
        });
    }

    function abrirModal() {
        if (procesando) return;
        archivo.value = '';
        estado.textContent = '';
        estado.classList.add('hidden');
        resetearUnidadFuente();
        actualizarControles(false);
        if (!modal.open) modal.showModal();
        archivo.focus();
    }

    function cerrarModal() {
        if (procesando) return;
        if (modal.open) modal.close();
    }

    function agregarProductosAInventario(productos) {
        const tbody = $('filas-tabla-inventario');
        if (!tbody || typeof window.agregarFilaInventario !== 'function') {
            throw new Error('No está disponible la tabla de inventario.');
        }

        const ubicacion = typeof window.obtenerUbicacionInventarioActiva === 'function'
            ? window.obtenerUbicacionInventarioActiva()
            : 'almacen';

        const codigosExistentes = new Set(
            Array.from(tbody.querySelectorAll('.inp-codigo'))
                .map(input => normalizarCodigo(input.value))
                .filter(Boolean)
        );

        let agregados = 0;
        let duplicados = 0;

        productos.forEach(producto => {
            const codigo = normalizarCodigo(producto.codigo);
            if (!codigo || codigosExistentes.has(codigo)) {
                duplicados++;
                return;
            }

            const cantidad = Number(producto.cantidad);
            if (!Number.isFinite(cantidad) || cantidad < 0) return;

            const fila = window.agregarFilaInventario(
                codigo,
                producto.descripcion || 'PRODUCTO NO ENCONTRADO',
                0
            );
            if (!fila) {
                duplicados++;
                return;
            }

            const valor = String(cantidad);
            fila.dataset.cantidadAlmacen = ubicacion === 'almacen' ? valor : '0';
            fila.dataset.cantidadPisoVentas = ubicacion === 'piso_ventas' ? valor : '0';

            const inputCantidad = fila.querySelector('.inp-cantidad');
            if (inputCantidad) {
                inputCantidad.value = valor;
                inputCantidad.dataset.valorAnterior = valor;
            }

            codigosExistentes.add(codigo);
            agregados++;
        });

        if (typeof window.renderizarProductosMovil === 'function') {
            window.renderizarProductosMovil();
        }
        if (typeof window.recalcularTotalEmpaques === 'function') {
            window.recalcularTotalEmpaques();
        }

        return { agregados, duplicados };
    }

    async function importarArchivo() {
        if (procesando) return;
        const seleccionado = archivo.files?.[0];
        if (!seleccionado) return;

        const extension = seleccionado.name.split('.').pop().toLowerCase();
        if (!['xml', 'xls', 'xlsx'].includes(extension)) {
            mostrarEstado('Selecciona un archivo XML, XLS o XLSX.', 'error');
            return;
        }
        if (seleccionado.size === 0 || seleccionado.size > MAX_BYTES) {
            mostrarEstado(
                seleccionado.size === 0
                    ? 'El archivo está vacío.'
                    : 'El archivo supera el límite permitido de 5 MB.',
                'error'
            );
            return;
        }

        actualizarControles(true);
        mostrarEstado('Leyendo el archivo y consultando el catálogo de productos...');

        try {
            const datos = new FormData();
            datos.append('archivo', seleccionado);

            const inventarioId = $('inventario-app')?.dataset.inventarioId || '';
            const respuesta = await fetch(
                '/api/inventario/' + encodeURIComponent(inventarioId) + '/importar-excel',
                {
                    method: 'POST',
                    body: datos,
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' }
                }
            );

            const resultado = await respuesta.json().catch(() => ({}));
            if (!respuesta.ok || !resultado.ok) {
                throw new Error(resultado.error || 'No se pudo procesar el archivo.');
            }

            const productos = resultado.productos || [];
            const productosPreparados = obtenerUnidadFuente() === 'unidades'
                ? convertirProductosAEmpaques(productos)
                : productos;
            const resumen = agregarProductosAInventario(productosPreparados);
            const noEncontrados = Number(resultado.productos_no_encontrados || 0);
            const duplicadosArchivo = Number(resultado.filas_duplicadas_agrupadas || 0);

            const detalles = [
                resumen.duplicados
                    ? resumen.duplicados + ' código(s) ya existente(s) omitido(s).'
                    : '',
                duplicadosArchivo
                    ? duplicadosArchivo + ' fila(s) repetidas agrupadas por código.'
                    : '',
                noEncontrados
                    ? noEncontrados + ' producto(s) sin coincidencia en el catálogo.'
                    : ''
            ].filter(Boolean);

            const mensaje = 'Importación completada: ' + resumen.agregados +
                ' producto(s) agregado(s).' +
                (detalles.length ? ' ' + detalles.join(' ') : '');

            archivo.value = '';
            actualizarControles(false);
            cerrarModal();

            if (typeof window.mostrarNotificacionInventario === 'function') {
                window.mostrarNotificacionInventario(mensaje, 'success');
            } else if (typeof window.mostrarNotificacion === 'function') {
                window.mostrarNotificacion({ tipo: 'success', mensaje });
            } else {
                alert(mensaje);
            }
        } catch (error) {
            console.error('Error al importar Excel al inventario:', error);
            mostrarEstado(error.message || 'No se pudo importar el archivo.', 'error');
        } finally {
            actualizarControles(false);
        }
    }

    document.querySelectorAll(
        '#btn-importar-excel-escritorio, #btn-importar-excel-movil'
    ).forEach(boton => {
        boton.addEventListener('click', () => {
            $('menu-acciones-escritorio')?.classList.add('hidden');
            $('menu-acciones-movil')?.classList.add('hidden');
            $('btn-menu-acciones-escritorio')?.setAttribute('aria-expanded', 'false');
            $('btn-menu-acciones-movil')?.setAttribute('aria-expanded', 'false');
            abrirModal();
        });
    });

    archivo.addEventListener('change', () => {
        const seleccionado = archivo.files?.[0];
        botonImportar.disabled = !seleccionado || procesando;
        opcionesUnidad?.classList.toggle('hidden', !seleccionado);
        // El nombre del archivo ya aparece en el selector nativo; no duplicarlo en el modal.
        estado.classList.add('hidden');
        actualizarAvisoUnidad();
    });

    modal.querySelectorAll('input[name="unidad-fuente-excel-inventario"]').forEach(opcion => {
        opcion.addEventListener('change', actualizarAvisoUnidad);
    });

    botonImportar.addEventListener('click', importarArchivo);
    botonCancelar.addEventListener('click', cerrarModal);
    modal.addEventListener('cancel', event => {
        event.preventDefault();
        cerrarModal();
    });

    // Permite cerrar desde el atributo onclick del diálogo, sin exponer estado interno.
    window.cerrarModalImportarExcelInventario = cerrarModal;
})();
