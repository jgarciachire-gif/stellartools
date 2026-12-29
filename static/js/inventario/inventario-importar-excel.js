(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const MAX_BYTES = 5 * 1024 * 1024;
    const modal = $('modal-importar-excel-inventario');
    const archivo = $('archivo-excel-inventario');
    const botonImportar = $('btn-procesar-excel-inventario');
    const botonCerrar = $('btn-cerrar-excel-inventario');
    const botonCancelar = $('btn-cancelar-excel-inventario');
    const estado = $('estado-importar-excel-inventario');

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
        botonCerrar.disabled = bloqueado;
        botonImportar.disabled = bloqueado || !archivo.files?.length;
        botonImportar.innerHTML = bloqueado
            ? '<i class="fa-solid fa-circle-notch animate-spin" aria-hidden="true"></i><span>Importando...</span>'
            : '<i class="fa-solid fa-file-import" aria-hidden="true"></i><span>Importar</span>';
    }

    function abrirModal() {
        if (procesando) return;
        archivo.value = '';
        estado.textContent = '';
        estado.classList.add('hidden');
        actualizarControles(false);
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        archivo.focus();
    }

    function cerrarModal() {
        if (procesando) return;
        modal.classList.add('hidden');
        modal.classList.remove('flex');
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

            const resumen = agregarProductosAInventario(resultado.productos || []);
            const noEncontrados = Number(resultado.productos_no_encontrados || 0);
            const duplicadosArchivo = Number(resultado.filas_duplicadas_agrupadas || 0);
            const mensajes = [
                resumen.agregados + ' producto(s) agregado(s) al inventario.',
                resumen.duplicados
                    ? resumen.duplicados + ' código(s) ya existente(s) fueron omitidos.'
                    : '',
                duplicadosArchivo
                    ? duplicadosArchivo + ' fila(s) repetidas del archivo se agruparon por código.'
                    : '',
                noEncontrados
                    ? noEncontrados + ' producto(s) muestran PRODUCTO NO ENCONTRADO.'
                    : ''
            ].filter(Boolean);

            mostrarEstado(
                mensajes.join(' '),
                noEncontrados || resumen.duplicados ? 'info' : 'success'
            );
            archivo.value = '';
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
        if (seleccionado) {
            mostrarEstado('Archivo seleccionado: ' + seleccionado.name);
        } else {
            estado.classList.add('hidden');
        }
    });

    botonImportar.addEventListener('click', importarArchivo);
    botonCerrar.addEventListener('click', cerrarModal);
    botonCancelar.addEventListener('click', cerrarModal);
    modal.addEventListener('click', event => {
        if (event.target === modal) cerrarModal();
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !modal.classList.contains('hidden')) {
            cerrarModal();
        }
    });
})();
