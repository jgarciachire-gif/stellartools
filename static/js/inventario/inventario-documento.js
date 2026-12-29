

        // =========================================================
        // ESTADO DEL INVENTARIO
        // =========================================================

        const inventarioApp =
            document.getElementById(
                'inventario-app'
            );

        const inventarioId =
            inventarioApp?.dataset.inventarioId;

        const estadoInicial =
            inventarioApp?.dataset.estado || 'borrador';

        const esProvisionalInventario =
            inventarioApp?.dataset.esProvisional === '1';

        const esCreadorInventario =
            inventarioApp?.dataset.esCreador === '1';

        /*
            * Estado inicial del documento.
            *
            * Guardamos una fotografía de los datos
            * persistidos al abrir la pantalla.
            *
            * Después la usaremos para saber si el
            * usuario realizó cambios sin guardar.
            */
        let productosInicialesInventario = [];


        /*
         * Convierte los productos a una estructura
         * estable para poder compararlos.
         */

        function normalizarProductosInventario(productos) {
            if (!Array.isArray(productos)) {
                return [];
            }

            return productos.map(producto => {
                const cantidadAlmacen = Number(
                    producto?.cantidad_almacen ??
                    producto?.zonas?.almacen ??
                    producto?.cantidad ??
                    0
                );

                const cantidadPisoVentas = Number(
                    producto?.cantidad_piso_ventas ??
                    producto?.zonas?.piso_ventas ??
                    0
                );

                return {
                    codigo: String(
                        producto?.codigo || ''
                    ).trim(),

                    descripcion: String(
                        producto?.descripcion || ''
                    ).trim(),

                    cantidad_almacen: cantidadAlmacen,
                    cantidad_piso_ventas: cantidadPisoVentas
                };
            });
        }



        /*
         * Captura el estado persistido al abrir
         * el documento.
         */
        function capturarEstadoInicialInventario() {

            try {

                productosInicialesInventario =
                    normalizarProductosInventario(
                        obtenerProductosInventario()
                    );

            } catch (error) {

                console.error(
                    'No se pudo capturar el estado inicial del inventario:',
                    error
                );

                productosInicialesInventario = [];

            }

        }

        function inventarioTieneCambios() {

            try {

                const productosActuales =
                    normalizarProductosInventario(
                        obtenerProductosInventario()
                    );

                return (
                    JSON.stringify(
                        productosActuales
                    ) !==
                    JSON.stringify(
                        productosInicialesInventario
                    )
                );

            } catch (error) {

                console.error(
                    'No se pudo comprobar cambios del inventario:',
                    error
                );

                return true;
            }

        }

        const parametrosInventario =
            new URLSearchParams(
                window.location.search
            );

        const esInventarioNuevo =
            parametrosInventario.get('nuevo') === '1';

        if (esInventarioNuevo) {

            window.history.replaceState(
                {
                    inventarioActual: true
                },
                document.title,
                window.location.pathname
            );

        } else {

            /*
             * Creamos una entrada adicional en el historial
             * para poder interceptar el botón "Atrás" del
             * navegador en Android.
             */
            window.history.pushState(
                {
                    inventarioActual: true
                },
                document.title,
                window.location.href
            );

        }

        /*
        * =========================================================
        * ATRÁS DEL NAVEGADOR / ANDROID
        * =========================================================
        *
        * El botón físico o gesto "Atrás" del celular debe pasar
        * por la misma lógica de salida que el botón "Volver".
        */
        window.addEventListener(
            'popstate',
            function () {

                /*
                 * Volvemos a colocar la entrada del inventario
                 * para evitar que el navegador abandone la página
                 * antes de mostrar la confirmación.
                 */
                window.history.pushState(
                    {
                        inventarioActual: true
                    },
                    document.title,
                    window.location.href
                );

                salirAlaBiblioteca();

            }
        );

        // =========================================================
        // UTILIDADES
        // =========================================================

        function obtenerFilasInventario() {

            return Array.from(
                document.querySelectorAll(
                    '#filas-tabla-inventario tr'
                )
            );

        }


        let ubicacionInventarioActiva = 'almacen';

        function cambiarUbicacionInventario(nuevaUbicacion) {
            if (
                nuevaUbicacion !== 'almacen' &&
                nuevaUbicacion !== 'piso_ventas'
            ) {
                return;
            }

            const filas = obtenerFilasInventario();

            // Guardar primero las cantidades de la ubicación actual.
            for (const fila of filas) {
                const input = fila.querySelector('.inp-cantidad');

                if (!input) {
                    continue;
                }

                if (ubicacionInventarioActiva === 'almacen') {
                    fila.dataset.cantidadAlmacen = input.value;
                } else {
                    fila.dataset.cantidadPisoVentas = input.value;
                }
            }

            // Mostrar las cantidades de la ubicación seleccionada.
            for (const fila of filas) {
                const input = fila.querySelector('.inp-cantidad');

                if (!input) {
                    continue;
                }

                const cantidad = nuevaUbicacion === 'almacen'
                    ? fila.dataset.cantidadAlmacen
                    : fila.dataset.cantidadPisoVentas;

                input.value = String(Number(cantidad ?? 0));
                input.dataset.valorAnterior = input.value;
            }

            ubicacionInventarioActiva = nuevaUbicacion;
            document
                .querySelectorAll('.btn-pestana-ubicacion')
                .forEach(boton => {

                    const esActiva =
                        boton.dataset.ubicacion === nuevaUbicacion;

                    boton.className =
                        `btn-pestana-ubicacion px-4 py-2 rounded-xl text-xs transition whitespace-nowrap ${esActiva
                            ? 'font-bold border border-slate-900 bg-slate-900 text-white shadow-xs'
                            : 'font-semibold border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                        }`;
                });

            const etiqueta = document.getElementById(
                'etiqueta-cantidad-inventario'
            );

            if (etiqueta) {
                etiqueta.textContent = nuevaUbicacion === 'almacen'
                    ? 'CANTIDAD'
                    : 'CANTIDAD';
            }

            recalcularTotalEmpaques();
            renderizarProductosMovil();
        }


        // =========================================================
        // VISTA MÓVIL — RENDERIZAR PRODUCTOS
        // =========================================================

        function renderizarProductosMovil() {

            const contenedor =
                document.getElementById(
                    'lista-productos-movil'
                );

            if (!contenedor) {
                return;
            }

            const filas =
                obtenerFilasInventario();

            contenedor.innerHTML = '';

            filas.forEach(
                function (fila) {

                    const inputCodigo =
                        fila.querySelector(
                            '.inp-codigo'
                        );

                    const inputDescripcion =
                        fila.querySelector(
                            '.inp-desc'
                        );

                    const inputCantidad =
                        fila.querySelector(
                            '.inp-cantidad'
                        );

                    if (
                        !inputCodigo ||
                        !inputDescripcion ||
                        !inputCantidad
                    ) {
                        return;
                    }

                    const codigo =
                        String(
                            inputCodigo.value || ''
                        ).trim();

                    const descripcion =
                        String(
                            inputDescripcion.value || ''
                        ).trim();

                    const cantidad =
                        String(
                            inputCantidad.value || '0'
                        ).trim();

                    if (!codigo) {
                        return;
                    }

                    const tarjeta =
                        document.createElement('div');

                    tarjeta.className =
                        'p-4 bg-white';

                    tarjeta.innerHTML = `
    <div class="flex items-start justify-between gap-3">

        <div class="min-w-0 flex-1">

            <p class="text-sm font-semibold
                      text-slate-800
                      break-words">
                ${escaparHtmlInventario(descripcion)}
            </p>

            <p class="mt-1 text-xs
                      text-slate-400">
                código:
                ${escaparHtmlInventario(codigo)}
            </p>

        </div>

        <div class="shrink-0">

            <div
                class="campo-cantidad-movil
                       w-20
                       min-h-[42px]
                       px-2 py-2
                       flex items-center justify-center
                       text-center
                       text-sm font-semibold
                       border border-slate-300
                       rounded-lg
                       select-none
                       ${estadoInicial === 'completado'
                            ? 'bg-slate-100 text-slate-500 cursor-default'
                            : 'bg-white text-slate-800 cursor-text active:bg-slate-50'}"
                role="textbox"
                aria-label="Cantidad"
                ${estadoInicial === 'completado'
                            ? 'aria-readonly="true"'
                            : 'aria-readonly="true"'}
                spellcheck="false"
            >${escaparHtmlInventario(cantidad)}</div>

        </div>

    </div>
`;

                    const cantidadMovil =
                        tarjeta.querySelector(
                            '.campo-cantidad-movil'
                        );

                    if (cantidadMovil) {

                        if (estadoInicial !== 'completado') {

                            cantidadMovil.addEventListener(
                                'click',
                                function () {

                                    if (
                                        this.getAttribute(
                                            'contenteditable'
                                        ) === 'true'
                                    ) {
                                        return;
                                    }

                                    const valorOriginal =
                                        String(
                                            inputCantidad.value || '0'
                                        ).trim();

                                    this.dataset.valorOriginal =
                                        valorOriginal;

                                    this.setAttribute(
                                        'contenteditable',
                                        'true'
                                    );

                                    this.setAttribute(
                                        'aria-readonly',
                                        'false'
                                    );

                                    this.setAttribute(
                                        'inputmode',
                                        'decimal'
                                    );

                                    this.textContent =
                                        valorOriginal;

                                    this.focus();

                                    const seleccion =
                                        window.getSelection();

                                    const rango =
                                        document.createRange();

                                    rango.selectNodeContents(this);

                                    seleccion.removeAllRanges();

                                    seleccion.addRange(rango);

                                }
                            );

                            cantidadMovil.addEventListener(
                                'keydown',
                                function (e) {

                                    if (
                                        e.key === 'Enter'
                                    ) {

                                        e.preventDefault();

                                        this.blur();

                                        return;
                                    }

                                    if (
                                        e.key === 'Escape'
                                    ) {

                                        e.preventDefault();

                                        this.textContent =
                                            this.dataset.valorOriginal ||
                                            inputCantidad.value ||
                                            '0';

                                        this.removeAttribute(
                                            'contenteditable'
                                        );

                                        this.setAttribute(
                                            'aria-readonly',
                                            'true'
                                        );

                                        this.blur();

                                        return;
                                    }

                                    /*
                                     * Durante la edición solo permitimos
                                     * números, coma y punto.
                                     */
                                    if (
                                        e.key.length === 1 &&
                                        !/^[0-9.,]$/.test(e.key)
                                    ) {
                                        e.preventDefault();
                                    }

                                }
                            );

                            cantidadMovil.addEventListener(
                                'input',
                                function () {

                                    /*
                                     * Evita pegar o introducir letras
                                     * durante la edición.
                                     */
                                    const valor =
                                        this.textContent
                                            .replace(/[^0-9.,]/g, '');

                                    if (
                                        this.textContent !== valor
                                    ) {
                                        this.textContent = valor;

                                        const rango =
                                            document.createRange();

                                        rango.selectNodeContents(this);

                                        rango.collapse(false);

                                        const seleccion =
                                            window.getSelection();

                                        seleccion.removeAllRanges();

                                        seleccion.addRange(rango);
                                    }

                                }
                            );

                            cantidadMovil.addEventListener(
                                'blur',
                                function () {

                                    if (
                                        this.getAttribute(
                                            'contenteditable'
                                        ) !== 'true'
                                    ) {
                                        return;
                                    }

                                    inputCantidad.value =
                                        this.textContent.trim();

                                    validarCantidadInventario(
                                        inputCantidad
                                    );

                                    this.textContent =
                                        inputCantidad.value || '0';

                                    this.removeAttribute(
                                        'contenteditable'
                                    );

                                    this.setAttribute(
                                        'aria-readonly',
                                        'true'
                                    );

                                    delete this.dataset.valorOriginal;

                                }
                            );

                        }

                    }
                    /*
                    * LONG PRESS — ELIMINAR PRODUCTO
                    *
                    * Solo disponible en borradores.
                    * Mantener presionada la tarjeta durante
                    * 650 ms abre la confirmación.
                    */
                    if (
                        estadoInicial !== 'completado'
                        && (
                            !esProvisionalInventario
                            || esCreadorInventario
                        )
                    ) {

                        let temporizadorLongPress = null;
                        let longPressActivado = false;

                        const iniciarLongPress = function () {

                            longPressActivado = false;

                            temporizadorLongPress =
                                setTimeout(
                                    async function () {

                                        longPressActivado = true;

                                        const cantidadActual =
                                            String(
                                                inputCantidad.value || '0'
                                            ).trim();

                                        const confirmar =
                                            await mostrarConfirmacion({
                                                titulo: '¿Eliminar producto?',
                                                mensaje:
                                                    `${descripcion}\n` +
                                                    `Cantidad: ${cantidadActual}`
                                            });

                                        if (!confirmar) {
                                            return;
                                        }

                                        /*
                                         * Eliminamos la fila real.
                                         * La tabla sigue siendo la fuente
                                         * de verdad del inventario.
                                         */
                                        fila.remove();

                                        recalcularTotalEmpaques();

                                        renderizarProductosMovil();

                                    },
                                    650
                                );
                        };

                        const cancelarLongPress = function () {

                            if (temporizadorLongPress) {

                                clearTimeout(
                                    temporizadorLongPress
                                );

                                temporizadorLongPress = null;

                            }

                        };

                        tarjeta.addEventListener(
                            'touchstart',
                            iniciarLongPress,
                            { passive: true }
                        );

                        tarjeta.addEventListener(
                            'touchend',
                            cancelarLongPress
                        );

                        tarjeta.addEventListener(
                            'touchcancel',
                            cancelarLongPress
                        );

                        tarjeta.addEventListener(
                            'touchmove',
                            cancelarLongPress,
                            { passive: true }
                        );

                    }

                    contenedor.appendChild(
                        tarjeta
                    );

                }
            );

        }


        function normalizarCantidadInventario(valor) {

            if (
                valor === null ||
                valor === undefined ||
                String(valor).trim() === ''
            ) {
                return 0;
            }

            const texto =
                String(valor).trim();

            const numero =
                Number(
                    texto.replace(',', '.')
                );

            if (
                !Number.isFinite(numero) ||
                numero < 0
            ) {
                return null;
            }

            /*
             * El backend recibe un número,
             * no el formato visual del campo.
             */
            return numero;
        }


        // =========================================================
        // TOTAL
        // =========================================================

        function recalcularTotalEmpaques() {

            let total = 0;

            document
                .querySelectorAll(
                    '.inp-cantidad'
                )
                .forEach(input => {

                    const valor =
                        normalizarCantidadInventario(
                            input.value
                        );

                    if (
                        valor !== null
                    ) {
                        total += valor;
                    }

                });

            const elemento =
                document.getElementById(
                    'total-empaques'
                );

            if (!elemento) {
                return;
            }

            elemento.textContent =
                total.toLocaleString(
                    'es-ES',
                    {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 3
                    }
                );

        }


        // =========================================================
        // VALIDACIÓN DE CANTIDAD
        // =========================================================

        function validarCantidadInventario(input) {

            if (!input) {
                return true;
            }

            const valorOriginal =
                String(input.value ?? '').trim();

            // Campo vacío = cero.
            if (!valorOriginal) {

                input.value = '0';
                input.dataset.valorAnterior = '0';

                recalcularTotalEmpaques();

                return true;
            }

            /*
             * Permitimos:
             * 12
             * 12.5
             * 12.50
             * 12.500
             * 12,5
             *
             * Máximo 3 decimales.
             */
            const patronCantidad =
                /^\d+(?:[.,]\d{0,3})?$/;

            if (!patronCantidad.test(valorOriginal)) {

                input.value =
                    input.dataset.valorAnterior || '0';

                mostrarNotificacionInventario(
                    'Cantidad inválida. Usa números enteros o decimales con máximo 3 decimales.'
                );

                recalcularTotalEmpaques();

                return false;
            }

            /*
             * Para validar numéricamente usamos punto,
             * pero NO modificamos lo que escribió el usuario.
             */
            const numero =
                Number(
                    valorOriginal.replace(',', '.')
                );

            if (
                !Number.isFinite(numero) ||
                numero < 0
            ) {

                input.value =
                    input.dataset.valorAnterior || '0';

                mostrarNotificacionInventario(
                    'La cantidad debe ser un número igual o mayor que cero.'
                );

                recalcularTotalEmpaques();

                return false;
            }

            /*
             * Conservamos exactamente el formato
             * introducido por el usuario.
             */
            input.value = valorOriginal;

            input.dataset.valorAnterior =
                valorOriginal;

            recalcularTotalEmpaques();

            return true;
        }

        function mostrarNotificacionInventario(
            mensaje,
            tipo = 'warning'
        ) {

            if (
                typeof mostrarNotificacion ===
                'function'
            ) {

                mostrarNotificacion({
                    tipo,
                    mensaje
                });

                return;
            }

            console.warn(
                mensaje
            );

        }


        // =========================================================
        // CONSTRUIR PAYLOAD
        // =========================================================


        function obtenerProductosInventario() {
            const filas = obtenerFilasInventario();
            const productos = [];

            for (const fila of filas) {
                const codigo = fila
                    .querySelector('.inp-codigo')
                    ?.value
                    ?.trim() || '';

                const descripcion = fila
                    .querySelector('.inp-desc')
                    ?.value
                    ?.trim() || '';

                const inputCantidad = fila.querySelector(
                    '.inp-cantidad'
                );

                if (!codigo) {
                    continue;
                }

                // Validar la cantidad que está visible.
                if (!validarCantidadInventario(inputCantidad)) {
                    throw new Error(
                        `Cantidad inválida para ${codigo}.`
                    );
                }

                // Persistir el valor editado en su ubicación.
                if (ubicacionInventarioActiva === 'almacen') {
                    fila.dataset.cantidadAlmacen =
                        inputCantidad.value;
                } else {
                    fila.dataset.cantidadPisoVentas =
                        inputCantidad.value;
                }

                const cantidadAlmacen =
                    normalizarCantidadInventario(
                        fila.dataset.cantidadAlmacen ?? 0
                    );

                const cantidadPisoVentas =
                    normalizarCantidadInventario(
                        fila.dataset.cantidadPisoVentas ?? 0
                    );

                if (
                    cantidadAlmacen === null ||
                    cantidadPisoVentas === null
                ) {
                    throw new Error(
                        `Cantidad inválida para ${codigo}.`
                    );
                }

                productos.push({
                    codigo,
                    descripcion,

                    // Compatibilidad con el campo histórico.
                    cantidad: cantidadAlmacen,

                    cantidad_almacen: cantidadAlmacen,
                    cantidad_piso_ventas: cantidadPisoVentas,

                    zonas: {
                        almacen: cantidadAlmacen,
                        piso_ventas: cantidadPisoVentas
                    }
                });
            }

            return productos;
        }


        // =========================================================
        // VACIAR LISTA
        // =========================================================

        async function vaciarListaInventario() {

            const filas =
                document.querySelectorAll(
                    '#filas-tabla-inventario tr'
                );

            if (!filas.length) {

                mostrarNotificacionInventario(
                    'La lista ya está vacía.',
                    'warning'
                );

                return;
            }


            const confirmar =
                await mostrarConfirmacion({
                    titulo: '¿Vaciar lista?',
                    mensaje:
                        'Se eliminarán todas las filas de este documento. Esta acción no eliminará el inventario y podrás volver a agregar productos.'
                });


            if (!confirmar) {
                return;
            }


            const tbody =
                document.getElementById(
                    'filas-tabla-inventario'
                );

            if (!tbody) {
                return;
            }


            tbody.innerHTML = '';


            recalcularTotalEmpaques();


            mostrarNotificacionInventario(
                'La lista fue vaciada correctamente.',
                'success'
            );

        }

        // =========================================================
        // ELIMINAR DOCUMENTO COMPLETO
        // =========================================================

        async function eliminarInventario() {

            const confirmar =
                await mostrarConfirmacion({
                    titulo: '¿Eliminar inventario?',
                    mensaje:
                        'Esta acción eliminará el documento completo y todos sus productos. Esta acción no se puede deshacer.'
                });

            if (!confirmar) {
                return;
            }

            const boton =
                document.getElementById(
                    'btn-eliminar-inventario'
                );

            if (boton) {

                boton.disabled = true;

                boton.classList.add(
                    'opacity-60',
                    'cursor-default'
                );

            }

            try {

                const response =
                    await fetch(
                        `/api/inventario/${inventarioId}`,
                        {
                            method: 'DELETE',
                            headers: {
                                'Accept':
                                    'application/json'
                            }
                        }
                    );

                const data =
                    await response
                        .json()
                        .catch(() => ({}));

                if (
                    !response.ok ||
                    !data.ok
                ) {

                    throw new Error(
                        data.error ||
                        'No se pudo eliminar el inventario.'
                    );

                }

                mostrarNotificacionInventario(
                    'Inventario eliminado correctamente.',
                    'success'
                );

                setTimeout(
                    () => {
                        window.location.replace('/inventario');
                    },
                    500
                );

            } catch (error) {

                console.error(
                    'Error al eliminar inventario:',
                    error
                );

                mostrarNotificacionInventario(
                    error.message ||
                    'No se pudo eliminar el inventario.',
                    'error'
                );

                if (boton) {

                    boton.disabled = false;

                    boton.classList.remove(
                        'opacity-60',
                        'cursor-default'
                    );

                }

            }

        }


        /* Confirma visualmente que el usuario quiere completar el inventario. */
        function mostrarModalConfirmarCompletar() {
            return new Promise(resolve => {
                const modal = document.createElement('div');

                modal.className =
                    'fixed inset-0 z-[150] flex items-center justify-center ' +
                    'bg-slate-900/50 backdrop-blur-sm p-4';

                modal.innerHTML = `
            <div class="w-full max-w-md rounded-2xl bg-white
                        p-6 shadow-2xl">

                <div class="flex items-center gap-3 mb-4">
                    <span class="flex h-11 w-11 items-center
                                 justify-center rounded-xl
                                 bg-emerald-50 text-emerald-700">
                        <i class="fa-solid fa-circle-check text-xl"></i>
                    </span>

                    <h2 class="text-lg font-bold text-slate-800">
                        Completar inventario
                    </h2>
                </div>

                <p class="text-sm leading-6 text-slate-600">
                    ¿Confirmas que deseas completar este inventario?
                    Una vez confirmado, el documento quedará bloqueado
                    para su edición.
                </p>

                <div class="mt-6 flex justify-end gap-3">
                    <button type="button"
                        data-accion="cancelar"
                        class="rounded-xl border border-slate-300
                               px-4 py-2 text-sm font-semibold
                               text-slate-700 hover:bg-slate-50">
                        Cancelar
                    </button>

                    <button type="button"
                        data-accion="confirmar"
                        class="rounded-xl bg-emerald-700 px-4 py-2
                               text-sm font-semibold text-white
                               hover:bg-emerald-800">
                        Aceptar
                    </button>
                </div>
            </div>
        `;

                // Resolver la promesa y retirar el modal.
                function finalizar(confirmado) {
                    modal.remove();
                    resolve(confirmado);
                }

                modal.querySelector('[data-accion="cancelar"]')
                    .addEventListener('click', () => finalizar(false));

                modal.querySelector('[data-accion="confirmar"]')
                    .addEventListener('click', () => finalizar(true));

                // Permitir cancelar haciendo clic fuera de la ventana.
                modal.addEventListener('click', event => {
                    if (event.target === modal) {
                        finalizar(false);
                    }
                });

                document.body.appendChild(modal);
            });
        }



        // =========================================================
        // GUARDAR
        // =========================================================

        async function guardarInventario(
            estado,
            destino = 'documento',
            confirmacionAceptada = false
        ) {
            // Pedir confirmación antes de completar.
            if (
                estado === 'completado' &&
                !confirmacionAceptada
            ) {
                const confirmado =
                    await mostrarModalConfirmarCompletar();

                // No guardar nada si el usuario cancela.
                if (!confirmado) {
                    return;
                }

                // Continuar el guardado después de confirmar.
                return guardarInventario(
                    estado,
                    destino,
                    true
                );
            }

            const botonGuardar =
                estado === 'completado'
                    ? document.getElementById(
                        'btn-guardar-inventario'
                    )
                    : document.getElementById(
                        'btn-guardar-borrador'
                    );

            if (botonGuardar) {
                botonGuardar.disabled = true;
                botonGuardar.classList.add(
                    'opacity-60',
                    'cursor-default'
                );
            }

            try {

                // Validar todas las cantidades antes
                // de enviar los datos.
                let cantidadesValidas = true;

                document
                    .querySelectorAll(
                        '.inp-cantidad'
                    )
                    .forEach(input => {

                        const esValida =
                            validarCantidadInventario(
                                input
                            );

                        if (!esValida) {
                            cantidadesValidas = false;
                        }

                    });

                // Si alguna cantidad es inválida,
                // detenemos el guardado antes del fetch.
                if (!cantidadesValidas) {
                    return;
                }

                const productos =
                    obtenerProductosInventario();

                // Un inventario completado debe contener
                // al menos un producto.
                // La cantidad puede ser 0; eso es válido.
                if (
                    estado === 'completado' &&
                    productos.length === 0
                ) {
                    mostrarNotificacionInventario(
                        'No puedes completar el inventario sin productos en la lista.',
                        'warning'
                    );

                    return;
                }

                const response =
                    await fetch(
                        `/api/inventario/${inventarioId}/guardar`,
                        {
                            method: 'POST',
                            headers: {
                                'Content-Type':
                                    'application/json',
                                'Accept':
                                    'application/json'
                            },
                            body: JSON.stringify({
                                estado,
                                productos
                            })
                        }
                    );

                const data =
                    await response.json()
                        .catch(() => ({}));

                if (!response.ok || !data.ok) {

                    throw new Error(
                        data.error ||
                        'No se pudo guardar el inventario.'
                    );

                }

                mostrarNotificacionInventario(
                    estado === 'completado'
                        ? 'Inventario completado correctamente.'
                        : 'Inventario guardado como borrador.',
                    'success'
                );

                window.dispatchEvent(new CustomEvent('inventario-guardado', {
                    detail: {id: inventarioId, estado}
                }));

                // Recarga para que el servidor
                // determine nuevamente el estado
                // y la vista.
                setTimeout(
                    () => {

                        window.location.href =
                            destino === 'biblioteca'
                                ? '/inventario'
                                : `/inventario/${inventarioId}`;

                    },
                    700
                );

            } catch (error) {

                console.error(
                    'Error al guardar inventario:',
                    error
                );

                mostrarNotificacionInventario(
                    error.message ||
                    'No se pudo guardar el inventario.',
                    'error'
                );

            } finally {

                if (botonGuardar) {

                    botonGuardar.disabled = false;

                    botonGuardar.classList.remove(
                        'opacity-60',
                        'cursor-default'
                    );

                }

            }

        }

        // =========================================================
        // MODAL DE SALIDA DEL INVENTARIO
        // =========================================================

        function mostrarModalSalidaInventario() {

            return new Promise(resolve => {

                const modalExistente =
                    document.getElementById(
                        'modal-salida-inventario'
                    );

                if (modalExistente) {
                    modalExistente.remove();
                }

                const esNuevo =
                    esInventarioNuevo;

                const titulo =
                    esNuevo
                        ? 'Documento sin completar'
                        : 'Documento modificado';

                const mensaje =
                    esNuevo
                        ? 'Este inventario todavía no está completado. ¿Qué deseas hacer con el documento?'
                        : 'El inventario tiene cambios sin guardar. ¿Qué deseas hacer con ellos?';

                const textoDescartar =
                    esNuevo
                        ? 'Descartar documento'
                        : 'Descartar cambios';

                const textoGuardar =
                    esNuevo
                        ? 'Guardar como borrador'
                        : 'Guardar cambios';

                const modal =
                    document.createElement('div');

                modal.id =
                    'modal-salida-inventario';

                modal.className =
                    'fixed inset-0 z-[200] ' +
                    'bg-slate-900/50 ' +
                    'flex items-center justify-center p-4';

                modal.innerHTML = `
            <div
                class="bg-white w-full max-w-md
                       rounded-2xl shadow-2xl
                       border border-slate-200"
                role="dialog"
                aria-modal="true"
                aria-labelledby="titulo-modal-salida-inventario"
            >

                <div class="px-6 py-5">

                    <div class="flex items-start gap-3">

                        <div
                            class="w-10 h-10
                                   rounded-xl
                                   bg-amber-100
                                   text-amber-700
                                   flex items-center
                                   justify-center
                                   shrink-0"
                        >
                            <i class="fa-solid fa-file-circle-exclamation"></i>
                        </div>

                        <div>

                            <h2
                                id="titulo-modal-salida-inventario"
                                class="text-lg font-bold
                                       text-slate-800"
                            >
                                ${titulo}
                            </h2>

                            <p
                                class="mt-2 text-sm
                                       leading-6
                                       text-slate-600"
                            >
                                ${mensaje}
                            </p>

                        </div>

                    </div>

                </div>

                <div
                    class="px-6 py-4
                           border-t border-slate-200
                           flex flex-col-reverse
                           sm:flex-row
                           sm:justify-end
                           gap-2"
                >

                    <button
                        type="button"
                        data-accion="cancelar"
                        class="px-4 py-2.5
                               rounded-xl
                               border border-slate-300
                               text-slate-700
                               font-semibold
                               hover:bg-slate-50
                               transition"
                    >
                        Cancelar
                    </button>

                    <button
                        type="button"
                        data-accion="descartar"
                        class="px-4 py-2.5
                               rounded-xl
                               border border-rose-200
                               text-rose-700
                               bg-rose-50
                               hover:bg-rose-100
                               font-semibold
                               transition"
                    >
                        ${textoDescartar}
                    </button>

                    <button
                        type="button"
                        data-accion="guardar"
                        class="px-4 py-2.5
                               rounded-xl
                               bg-emerald-600
                               hover:bg-emerald-700
                               text-white
                               font-semibold
                               transition"
                    >
                        ${textoGuardar}
                    </button>

                </div>

            </div>
        `;

                document.body.appendChild(modal);

                const cerrar =
                    accion => {

                        modal.remove();

                        resolve(accion);
                    };

                modal
                    .querySelector(
                        '[data-accion="cancelar"]'
                    )
                    ?.addEventListener(
                        'click',
                        () => cerrar('cancelar')
                    );

                modal
                    .querySelector(
                        '[data-accion="descartar"]'
                    )
                    ?.addEventListener(
                        'click',
                        () => cerrar('descartar')
                    );

                modal
                    .querySelector(
                        '[data-accion="guardar"]'
                    )
                    ?.addEventListener(
                        'click',
                        () => cerrar('guardar')
                    );

                /*
                 * Clic sobre el fondo = Cancelar.
                 */
                modal.addEventListener(
                    'click',
                    event => {

                        if (event.target === modal) {
                            cerrar('cancelar');
                        }

                    }
                );

                /*
                 * Escape = Cancelar.
                 */
                const manejarEscape =
                    event => {

                        if (event.key !== 'Escape') {
                            return;
                        }

                        document.removeEventListener(
                            'keydown',
                            manejarEscape
                        );

                        cerrar('cancelar');
                    };

                document.addEventListener(
                    'keydown',
                    manejarEscape
                );

                /*
                 * El botón Guardar recibe el foco
                 * para facilitar el uso con teclado.
                 */
                modal
                    .querySelector(
                        '[data-accion="guardar"]'
                    )
                    ?.focus();

            });
        }

        // =========================================================
        // SALIDA HACIA LA BIBLIOTECA
        // =========================================================

        async function salirAlaBiblioteca() {

            /*
             * Un inventario completado puede salir
             * directamente hacia la Biblioteca.
             */
            if (estadoInicial === 'completado') {

                window.location.href =
                    '/inventario';

                return;
            }


            /*
             * Un documento nuevo siempre debe preguntar
             * antes de salir, aunque todavía esté vacío.
             */
            if (!esInventarioNuevo && !inventarioTieneCambios()) {

                window.location.href =
                    '/inventario';

                return;
            }


            /*
             * Mostrar las tres acciones.
             */
            const accion =
                await mostrarModalSalidaInventario();


            /*
             * Cancelar:
             * permanecemos en el documento.
             */
            if (accion === 'cancelar') {
                return;
            }


            /*
             * Guardar:
             * se guardará como borrador y después
             * iremos a la Biblioteca.
             */
            if (accion === 'guardar') {

                await guardarInventario(
                    'borrador',
                    'biblioteca'
                );

                return;
            }


            /*
             * Descartar.
             *
             * Para un borrador existente basta con
             * abandonar la pantalla: los cambios todavía
             * no existen en la base de datos.
             *
             * Para un documento nuevo necesitaremos
             * el endpoint seguro de descarte.
             */
            if (accion === 'descartar') {

                /*
                 * Borrador existente:
                 * los cambios todavía solo están en pantalla.
                 * Salimos sin modificar la base de datos.
                 */
                if (!esInventarioNuevo) {

                    window.location.href =
                        '/inventario';

                    return;
                }


                /*
                 * Documento nuevo:
                 * eliminar el borrador creado automáticamente
                 * por el servidor.
                 */
                try {

                    const response =
                        await fetch(
                            `/api/inventario/${inventarioId}/descartar`,
                            {
                                method: 'DELETE',
                                headers: {
                                    'Accept':
                                        'application/json'
                                }
                            }
                        );


                    const data =
                        await response
                            .json()
                            .catch(() => ({}));


                    if (
                        !response.ok ||
                        !data.ok
                    ) {

                        throw new Error(
                            data.error ||
                            'No se pudo descartar el documento.'
                        );

                    }


                    /*
                     * El borrador fue eliminado correctamente.
                     */
                    window.location.href =
                        '/inventario';

                } catch (error) {

                    console.error(
                        'Error al descartar inventario:',
                        error
                    );

                    mostrarNotificacionInventario(
                        error.message ||
                        'No se pudo descartar el documento.'
                    );

                }

            }

        }


        // =========================================================
        // EVENTOS
        // =========================================================

        document.addEventListener(
            'DOMContentLoaded',
            function () {

                // Cantidades iniciales.
                document
                    .querySelectorAll(
                        '.inp-cantidad'
                    )
                    .forEach(input => {

                        const valor =
                            String(
                                input.value || '0'
                            )
                                .trim()
                                .replace(',', '.');

                        const numero =
                            Number(valor);

                        if (
                            Number.isFinite(numero)
                        ) {
                            input.value =
                                String(numero);
                        } else {
                            input.value = '0';
                        }

                        input.dataset.valorAnterior =
                            input.value;

                        input.addEventListener(
                            'input',
                            function () {

                                // Mientras escribe, no modificamos
                                // el formato introducido.
                                recalcularTotalEmpaques();

                            }
                        );

                        input.addEventListener(
                            'blur',
                            function () {

                                validarCantidadInventario(
                                    input
                                );

                            }
                        );

                    });

                // Guardar como completado.
                document
                    .getElementById(
                        'btn-guardar-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function () {

                            guardarInventario(
                                'completado'
                            );

                        }
                    );

                // =========================================================
                // ACCIONES MÓVILES DEL DOCUMENTO
                // =========================================================

                // Guardar como completado.
                document
                    .getElementById(
                        'btn-guardar-inventario-movil'
                    )
                    ?.addEventListener(
                        'click',
                        function () {

                            guardarInventario(
                                'completado'
                            );

                        }
                    );


                // Abrir / cerrar menú de acciones.
                document
                    .getElementById(
                        'btn-menu-acciones-movil'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.stopPropagation();

                            const menu =
                                document.getElementById(
                                    'menu-acciones-movil'
                                );

                            if (!menu) {
                                return;
                            }

                            const estaOculto =
                                menu.classList.contains('hidden');

                            menu.classList.toggle(
                                'hidden',
                                !estaOculto
                            );

                            this.setAttribute(
                                'aria-expanded',
                                String(estaOculto)
                            );

                        }
                    );


                // Importar productos.
                document
                    .getElementById(
                        'btn-importar-productos-movil'
                    )
                    ?.addEventListener(
                        'click',
                        function () {

                            document
                                .getElementById(
                                    'menu-acciones-movil'
                                )
                                ?.classList.add('hidden');

                            window.abrirImportadorInventario();

                        }
                    );

                // Vaciar lista.
                document
                    .getElementById(
                        'btn-vaciar-lista-movil'
                    )
                    ?.addEventListener(
                        'click',
                        async function () {

                            // Cerrar el menú antes de ejecutar la acción.
                            document
                                .getElementById(
                                    'menu-acciones-movil'
                                )
                                ?.classList.add('hidden');

                            // Ejecutar exactamente la misma función
                            // utilizada por escritorio.
                            await vaciarListaInventario();

                        }
                    );


                // Eliminar inventario completo.
                document
                    .getElementById(
                        'btn-eliminar-inventario-movil'
                    )
                    ?.addEventListener(
                        'click',
                        function () {

                            document
                                .getElementById(
                                    'menu-acciones-movil'
                                )
                                ?.classList.add('hidden');

                            eliminarInventario();

                        }
                    );




                // Cerrar menú al tocar fuera.
                document.addEventListener(
                    'click',
                    function (e) {

                        const menu =
                            document.getElementById(
                                'menu-acciones-movil'
                            );

                        const boton =
                            document.getElementById(
                                'btn-menu-acciones-movil'
                            );

                        if (!menu || !boton) {
                            return;
                        }

                        if (
                            !menu.contains(e.target) &&
                            !boton.contains(e.target)
                        ) {

                            menu.classList.add('hidden');

                            boton.setAttribute(
                                'aria-expanded',
                                'false'
                            );

                        }

                    }
                );
                // Cerrar menú de escritorio al hacer clic fuera.
                document.addEventListener(
                    'click',
                    function (e) {

                        const menu =
                            document.getElementById(
                                'menu-acciones-escritorio'
                            );

                        const boton =
                            document.getElementById(
                                'btn-menu-acciones-escritorio'
                            );

                        if (!menu || !boton) {
                            return;
                        }

                        if (
                            !menu.contains(e.target) &&
                            !boton.contains(e.target)
                        ) {

                            menu.classList.add('hidden');

                            boton.setAttribute(
                                'aria-expanded',
                                'false'
                            );

                        }

                    }
                );

                recalcularTotalEmpaques();

                document
                    .getElementById(
                        'btn-volver-inventarios-movil'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();

                            salirAlaBiblioteca();

                        }
                    );

                document
                    .getElementById(
                        'btn-eliminar-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        eliminarInventario
                    );

                document
                    .getElementById(
                        'btn-volver-inventarios'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();

                            salirAlaBiblioteca();

                        }
                    );

                document
                    .getElementById(
                        'btn-agregar-fila-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function () {

                            const fila =
                                agregarFilaInventario();

                            if (fila) {

                                const codigo =
                                    fila.querySelector(
                                        '.inp-codigo'
                                    );

                                codigo?.focus();

                            }

                        }
                    );

                document
                    .getElementById(
                        'btn-importar-productos'
                    )
                    ?.addEventListener(
                        'click',
                        function () {
                            window.abrirImportadorInventario();
                        }
                    );


                document
                    .getElementById(
                        'btn-cerrar-importador-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function () {
                            window.cerrarImportadorInventario();
                        }
                    );


                document
                    .getElementById(
                        'btn-cancelar-importador-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function () {
                            window.cerrarImportadorInventario();
                        }
                    );

                document.addEventListener(
                    'click',
                    function (e) {

                        const combos = [
                            {
                                combo: 'combo-proveedor-inventario',
                                opciones: 'opciones-proveedor-inventario'
                            },
                            {
                                combo: 'combo-departamento-inventario',
                                opciones: 'opciones-departamento-inventario'
                            },
                            {
                                combo: 'combo-grupo-inventario',
                                opciones: 'opciones-grupo-inventario'
                            },
                            {
                                combo: 'combo-subgrupo-inventario',
                                opciones: 'opciones-subgrupo-inventario'
                            },
                            {
                                combo: 'combo-marca-inventario',
                                opciones: 'opciones-marca-inventario'
                            }
                        ];

                        combos.forEach(
                            config => {

                                const combo =
                                    document.getElementById(
                                        config.combo
                                    );

                                const dropdown =
                                    document.getElementById(
                                        config.opciones
                                    );

                                if (
                                    !combo ||
                                    !dropdown
                                ) {
                                    return;
                                }

                                if (
                                    !combo.contains(
                                        e.target
                                    )
                                ) {

                                    dropdown.classList.add(
                                        'hidden'
                                    );

                                }

                            }
                        );

                    }
                );

                document
                    .getElementById(
                        'btn-ejecutar-importacion-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        importarProductosInventario
                    );


                document
                    .getElementById(
                        'buscar-proveedor-inventario'
                    )
                    ?.addEventListener(
                        'input',
                        filtrarProveedoresInventario
                    );

                document
                    .getElementById(
                        'buscar-proveedor-inventario'
                    )
                    ?.addEventListener(
                        'focus',
                        mostrarOpcionesProveedorInventario
                    );

                document
                    .getElementById(
                        'buscar-proveedor-inventario'
                    )
                    ?.addEventListener(
                        'keydown',
                        navegarProveedoresInventario
                    );

                activarSelectorInventario(
                    'buscar-departamento-inventario',
                    'departamento'
                );

                activarSelectorInventario(
                    'buscar-grupo-inventario',
                    'grupo'
                );

                activarSelectorInventario(
                    'buscar-subgrupo-inventario',
                    'subgrupo'
                );

                activarSelectorInventario(
                    'buscar-marca-inventario',
                    'marca'
                );

                document
                    .getElementById(
                        'btn-limpiar-departamento-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();
                            e.stopPropagation();

                            limpiarDepartamentoInventario();

                        }
                    );


                document
                    .getElementById(
                        'btn-limpiar-grupo-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();
                            e.stopPropagation();

                            limpiarGrupoInventario();

                        }
                    );


                document
                    .getElementById(
                        'btn-limpiar-subgrupo-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();
                            e.stopPropagation();

                            limpiarSubgrupoInventario();

                        }
                    );


                document
                    .getElementById(
                        'btn-limpiar-marca-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();
                            e.stopPropagation();

                            limpiarMarcaInventario();

                        }
                    );

                // Permite filtrar las opciones escribiendo en cada combo.
                [
                    ['buscar-departamento-inventario', 'departamento'],
                    ['buscar-grupo-inventario', 'grupo'],
                    ['buscar-subgrupo-inventario', 'subgrupo'],
                    ['buscar-marca-inventario', 'marca']
                ].forEach(
                    ([id, tipo]) => {

                        document
                            .getElementById(id)
                            ?.addEventListener(
                                'input',
                                function () {

                                    filtrarOpcionesInventario(
                                        tipo
                                    );

                                }
                            );

                    }
                );

                document
                    .getElementById(
                        'btn-limpiar-proveedor-inventario'
                    )
                    ?.addEventListener(
                        'click',
                        limpiarProveedorInventario
                    );

                document.addEventListener(
                    'keydown',
                    function (e) {

                        if (
                            e.key === 'Escape'
                        ) {

                            const modal =
                                document.getElementById(
                                    'modal-importar-inventario'
                                );

                            if (
                                modal &&
                                !modal.classList.contains(
                                    'hidden'
                                )
                            ) {

                                cerrarImportadorInventario();

                            }

                        }

                    }
                );

                document
                    .querySelectorAll(
                        '#filas-tabla-inventario tr'
                    )
                    .forEach(
                        configurarFilaInventario
                    );
                // Capturar el estado real del documento
                // después de cargar y configurar sus filas.
                capturarEstadoInicialInventario();

                // Sincronizar la vista móvil
                // con las filas reales del inventario.
                renderizarProductosMovil();


                document
                    .getElementById('filas-tabla-inventario')
                    ?.addEventListener(
                        'click',
                        function (e) {

                            const boton =
                                e.target.closest(
                                    '.btn-eliminar-fila'
                                );

                            if (!boton) {
                                return;
                            }

                            if (
                                esProvisionalInventario
                                && !esCreadorInventario
                            ) {
                                return;
                            }

                            const fila =
                                boton.closest('tr');

                            if (!fila) {
                                return;
                            }

                            fila.remove();

                            recalcularTotalEmpaques();

                        }
                    );
                // =========================================================
                // AGREGAR PRODUCTO — VISTA MÓVIL
                // =========================================================

                document
                    .getElementById(
                        'btn-agregar-producto-movil'
                    )
                    ?.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();

                            const fila =
                                agregarFilaInventario();

                            if (!fila) {

                                mostrarNotificacionInventario(
                                    'No se pudo preparar el producto.'
                                );

                                return;
                            }

                            const inputCodigo =
                                fila.querySelector(
                                    '.inp-codigo'
                                );

                            if (!inputCodigo) {
                                return;
                            }

                            abrirModalProductoMovil(
                                inputCodigo
                            );

                        }
                    );
            }
        );

        // =========================================================
        // CONTROLES DEL MODAL DE PRODUCTOS MÓVIL
        // =========================================================

        document
            .getElementById(
                'btn-cerrar-producto-movil'
            )
            ?.addEventListener(
                'click',
                cerrarModalProductoMovil
            );

        const inputBuscarProductoMovil =
            document.getElementById(
                'input-buscar-producto-movil'
            );

        inputBuscarProductoMovil?.addEventListener(
            'focus',
            function () {
                this.removeAttribute('readonly');
            },
            { once: true }
        );

        inputBuscarProductoMovil?.addEventListener(
            'keydown',
            function (e) {

                // ENTER → convertir texto en badge
                if (e.key === 'Enter') {

                    e.preventDefault();
                    e.stopPropagation();

                    const valor =
                        String(
                            this.value || ''
                        ).trim();

                    if (valor) {
                        agregarEtiquetaProductoMovil(
                            valor
                        );
                    }

                    return;
                }


                // BACKSPACE → eliminar último badge
                if (
                    e.key === 'Backspace' &&
                    this.value === '' &&
                    etiquetasFiltroProductosMovil.length > 0
                ) {

                    e.preventDefault();
                    e.stopPropagation();

                    removerUltimaEtiquetaProductoMovil();

                }

            }
        );

        document
            .getElementById(
                'btn-cancelar-producto-movil'
            )
            ?.addEventListener(
                'click',
                cerrarModalProductoMovil
            );

        document
            .getElementById(
                'btn-agregar-producto-seleccionado-movil'
            )
            ?.addEventListener(
                'click',
                confirmarProductoSeleccionadoMovil
            );


        document
            .getElementById(
                'input-buscar-producto-movil'
            )
            ?.addEventListener(
                'input',
                function () {

                    clearTimeout(
                        temporizadorBusquedaMovil
                    );

                    temporizadorBusquedaMovil =
                        setTimeout(
                            buscarProductosMovil,
                            300
                        );

                }
            );


        document
            .getElementById(
                'modal-producto-movil'
            )
            ?.addEventListener(
                'click',
                function (e) {

                    if (
                        e.target.id ===
                        'modal-producto-movil'
                    ) {
                        cerrarModalProductoMovil();
                    }

                }
            );

        // =========================================================
        // BUSCADOR DE PRODUCTOS — VISTA MÓVIL
        // =========================================================

        let inputCodigoMovilActivo = null;
        let temporizadorBusquedaMovil = null;

        let etiquetasFiltroProductosMovil = [];

        // Producto seleccionado pendiente de confirmar.
        let productoSeleccionadoModalMovil = null;

        // =========================================================
        // BADGES — BUSCADOR DE PRODUCTOS MÓVIL
        // =========================================================

        function normalizarTextoProductoMovil(texto) {

            if (!texto) {
                return '';
            }

            return String(texto)
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .trim();
        }


        function renderizarEtiquetasProductoMovil() {

            const contenedor =
                document.getElementById(
                    'lista-etiquetas-producto-movil'
                );

            if (!contenedor) {
                return;
            }

            contenedor.innerHTML = '';

            etiquetasFiltroProductosMovil.forEach(
                function (etiqueta, indice) {

                    const badge =
                        document.createElement('span');

                    badge.className =
                        'inline-flex items-center gap-1 ' +
                        'px-2 py-1 ' +
                        'rounded-lg ' +
                        'bg-slate-100 ' +
                        'text-slate-700 ' +
                        'text-xs font-medium';

                    const texto =
                        document.createElement('span');

                    texto.textContent =
                        etiqueta;

                    const boton =
                        document.createElement('button');

                    boton.type = 'button';

                    boton.className =
                        'ml-0.5 ' +
                        'text-slate-400 ' +
                        'active:text-rose-500';

                    boton.title =
                        'Quitar filtro';

                    boton.innerHTML =
                        '<i class="fa-solid fa-xmark text-[10px]"></i>';

                    boton.addEventListener(
                        'click',
                        function (e) {

                            e.preventDefault();
                            e.stopPropagation();

                            etiquetasFiltroProductosMovil.splice(
                                indice,
                                1
                            );

                            renderizarEtiquetasProductoMovil();

                            buscarProductosMovil();
                        }
                    );

                    badge.appendChild(texto);
                    badge.appendChild(boton);

                    contenedor.appendChild(badge);

                }
            );
        }


        function agregarEtiquetaProductoMovil(valor) {

            const valorLimpio =
                String(valor || '').trim();

            if (!valorLimpio) {
                return;
            }

            const existe =
                etiquetasFiltroProductosMovil.some(
                    function (etiqueta) {

                        return (
                            normalizarTextoProductoMovil(
                                etiqueta
                            ) ===
                            normalizarTextoProductoMovil(
                                valorLimpio
                            )
                        );

                    }
                );

            if (existe) {
                return;
            }

            etiquetasFiltroProductosMovil.push(
                valorLimpio
            );

            renderizarEtiquetasProductoMovil();

            const inputBuscar =
                document.getElementById(
                    'input-buscar-producto-movil'
                );

            if (inputBuscar) {
                inputBuscar.value = '';
                inputBuscar.focus();
            }

            buscarProductosMovil();
        }


        function removerUltimaEtiquetaProductoMovil() {

            if (
                etiquetasFiltroProductosMovil.length === 0
            ) {
                return;
            }

            etiquetasFiltroProductosMovil.pop();

            renderizarEtiquetasProductoMovil();

            buscarProductosMovil();
        }

        function mostrarProductoSeleccionadoMovil(
            codigo,
            descripcion
        ) {

            const resultados =
                document.getElementById(
                    'resultados-productos-movil'
                );

            const inputBuscar =
                document.getElementById(
                    'input-buscar-producto-movil'
                );

            const botonAgregar =
                document.getElementById(
                    'btn-agregar-producto-seleccionado-movil'
                );

            if (
                !resultados ||
                !botonAgregar
            ) {
                return;
            }

            productoSeleccionadoModalMovil = {
                codigo: String(codigo || '').trim(),
                descripcion: String(descripcion || '').trim()
            };

            // Ocultar temporalmente la búsqueda.
            if (inputBuscar) {
                inputBuscar.value = '';
                inputBuscar.disabled = true;
            }

            renderizarEtiquetasProductoMovil();

            resultados.innerHTML = `
        <div class="p-4">

            <div
                class="rounded-2xl
                       border border-slate-200
                       bg-slate-50
                       p-4"
            >

                <div class="flex items-start gap-3">

                    <div
                        class="w-10 h-10
                               shrink-0
                               rounded-xl
                               bg-slate-200
                               flex items-center
                               justify-center"
                    >
                        <i
                            class="fa-solid fa-box
                                   text-slate-500"
                        ></i>
                    </div>

                    <div class="min-w-0 flex-1">

                        <p
                            class="text-sm
                                   font-semibold
                                   text-slate-800
                                   break-words"
                        >
                            ${escaparHtmlInventario(descripcion)}
                        </p>

                        <p
                            class="mt-1
                                   text-xs
                                   text-slate-400"
                        >
                            Código:
                            ${escaparHtmlInventario(codigo)}
                        </p>

                    </div>

                </div>


                <!-- CANTIDAD -->

                <div class="mt-5">

                    <label
                        for="cantidad-producto-modal-movil"
                        class="block
                            text-sm
                            font-semibold
                            text-slate-700
                            mb-2"
                    >
                        Cantidad
                    </label>

                    <div
                        id="cantidad-producto-modal-movil"
                        class="w-20
                            min-h-[44px]
                            px-3 py-2
                            flex items-center justify-center
                            text-lg
                            font-semibold
                            text-center
                            border border-slate-300
                            rounded-xl
                            bg-white
                            cursor-text
                            select-none
                            focus:outline-none
                            focus:ring-2
                            focus:ring-slate-500/30"
                        role="textbox"
                        aria-label="Cantidad"
                        aria-readonly="true"
                        spellcheck="false"
                    >0</div>

                    <p
                        class="mt-2
                            text-xs
                            text-slate-400
                            text-center"
                    >
                        Ingresa cantidad en bultos.
                    </p>

                </div>

            </div>


            <!-- CAMBIAR PRODUCTO -->

            <button
                type="button"
                id="btn-cambiar-producto-movil"
                class="mt-3 w-full
                       px-4 py-3
                       rounded-xl
                       border border-slate-200
                       text-slate-600
                       font-semibold
                       text-sm
                       bg-slate-200
                       active:bg-slate-50"
            >
                <i class="fa-solid fa-arrow-left mr-1"></i>
                Cambiar producto
            </button>

        </div>
    `;

            botonAgregar.classList.remove('hidden');

            const cantidadMovil =
                document.getElementById(
                    'cantidad-producto-modal-movil'
                );

            if (cantidadMovil) {

                cantidadMovil.dataset.valorOriginal = '0';

                cantidadMovil.addEventListener(
                    'click',
                    function () {

                        if (
                            this.getAttribute(
                                'contenteditable'
                            ) === 'true'
                        ) {
                            return;
                        }

                        const valorOriginal =
                            String(
                                this.textContent || '0'
                            ).trim() || '0';

                        this.dataset.valorOriginal =
                            valorOriginal;

                        this.setAttribute(
                            'contenteditable',
                            'true'
                        );

                        this.setAttribute(
                            'aria-readonly',
                            'false'
                        );

                        this.setAttribute(
                            'inputmode',
                            'decimal'
                        );

                        this.focus();

                        const seleccion =
                            window.getSelection();

                        const rango =
                            document.createRange();

                        rango.selectNodeContents(this);

                        seleccion.removeAllRanges();

                        seleccion.addRange(rango);

                    }
                );

                cantidadMovil.addEventListener(
                    'keydown',
                    function (e) {

                        if (e.key === 'Enter') {

                            e.preventDefault();
                            e.stopPropagation();

                            this.blur();

                            confirmarProductoSeleccionadoMovil();

                            return;
                        }

                        if (e.key === 'Escape') {

                            e.preventDefault();
                            e.stopPropagation();

                            this.textContent =
                                this.dataset.valorOriginal || '0';

                            this.removeAttribute(
                                'contenteditable'
                            );

                            this.setAttribute(
                                'aria-readonly',
                                'true'
                            );

                            this.blur();

                            return;
                        }

                        if (
                            e.key.length === 1 &&
                            !/^[0-9.,]$/.test(e.key)
                        ) {
                            e.preventDefault();
                        }

                    }
                );

                cantidadMovil.addEventListener(
                    'input',
                    function () {

                        const valor =
                            this.textContent
                                .replace(/[^0-9.,]/g, '');

                        if (
                            this.textContent !== valor
                        ) {

                            this.textContent = valor;

                            const rango =
                                document.createRange();

                            rango.selectNodeContents(this);

                            rango.collapse(false);

                            const seleccion =
                                window.getSelection();

                            seleccion.removeAllRanges();

                            seleccion.addRange(rango);
                        }

                    }
                );

                cantidadMovil.addEventListener(
                    'blur',
                    function () {

                        if (
                            this.getAttribute(
                                'contenteditable'
                            ) !== 'true'
                        ) {
                            return;
                        }

                        const valor =
                            this.textContent.trim() || '0';

                        /*
                         * Creamos un input temporal únicamente
                         * para reutilizar la validación existente.
                         * No permanece en el DOM.
                         */
                        const inputTemporal =
                            document.createElement('input');

                        inputTemporal.type = 'text';
                        inputTemporal.value = valor;

                        const cantidadValida =
                            validarCantidadInventario(
                                inputTemporal
                            );

                        if (!cantidadValida) {

                            this.textContent =
                                this.dataset.valorOriginal || '0';

                        } else {

                            this.textContent =
                                inputTemporal.value || '0';

                        }

                        this.removeAttribute(
                            'contenteditable'
                        );

                        this.setAttribute(
                            'aria-readonly',
                            'true'
                        );

                    }
                );
            }

            document
                .getElementById(
                    'btn-cambiar-producto-movil'
                )
                ?.addEventListener(
                    'click',
                    volverBuscadorProductoMovil
                );
        }

        function volverBuscadorProductoMovil() {

            productoSeleccionadoModalMovil = null;

            const resultados =
                document.getElementById(
                    'resultados-productos-movil'
                );

            const inputBuscar =
                document.getElementById(
                    'input-buscar-producto-movil'
                );

            const botonAgregar =
                document.getElementById(
                    'btn-agregar-producto-seleccionado-movil'
                );

            if (botonAgregar) {
                botonAgregar.classList.add('hidden');
            }

            if (inputBuscar) {
                inputBuscar.disabled = false;
                inputBuscar.value = '';
            }

            if (resultados) {
                resultados.innerHTML = `
            <div
                class="p-6
                       text-center
                       text-sm
                       text-slate-400"
            >
                Escribe para buscar un producto
            </div>
        `;
            }

            setTimeout(
                function () {
                    inputBuscar?.focus();
                },
                50
            );
        }


        function confirmarProductoSeleccionadoMovil() {

            if (
                !productoSeleccionadoModalMovil ||
                !inputCodigoMovilActivo
            ) {
                return;
            }

            const cantidadMovil =
                document.getElementById(
                    'cantidad-producto-modal-movil'
                );

            if (!cantidadMovil) {
                return;
            }

            /*
             * La cantidad ahora se muestra en un DIV
             * contenteditable, por lo que debemos leer
             * su texto en lugar de .value.
             */
            const valorCantidad =
                cantidadMovil.textContent.trim() || '0';

            /*
             * Usamos un input temporal únicamente para
             * reutilizar la validación existente.
             */
            const inputCantidad =
                document.createElement('input');

            inputCantidad.type = 'text';
            inputCantidad.value = valorCantidad;

            const cantidadValida =
                validarCantidadInventario(
                    inputCantidad
                );

            if (!cantidadValida) {

                cantidadMovil.textContent =
                    inputCantidad.dataset.valorAnterior ||
                    '0';

                cantidadMovil.focus();

                return;
            }

            const cantidad =
                inputCantidad.value || '0';

            // La fila ya existe desde "Agregar Producto".
            inputCodigoMovilActivo.value =
                productoSeleccionadoModalMovil.codigo;

            const fila =
                inputCodigoMovilActivo.closest('tr');

            if (!fila) {
                return;
            }

            const inputDescripcion =
                fila.querySelector('.inp-desc');

            const inputCantidadInventario =
                fila.querySelector('.inp-cantidad');

            if (inputDescripcion) {
                inputDescripcion.value =
                    productoSeleccionadoModalMovil.descripcion;
            }

            if (inputCantidadInventario) {
                inputCantidadInventario.value =
                    cantidad;

                inputCantidadInventario.dataset.valorAnterior =
                    cantidad;

                inputCantidadInventario.dispatchEvent(
                    new Event('input', {
                        bubbles: true
                    })
                );
            }

            fila.dataset.codigo =
                productoSeleccionadoModalMovil.codigo;

            productoSeleccionadoModalMovil = null;

            cerrarModalProductoMovil();

            renderizarProductosMovil();

            recalcularTotalEmpaques();
        }



        function abrirModalProductoMovil(inputCodigo) {

            const modal =
                document.getElementById(
                    'modal-producto-movil'
                );

            const inputBuscar =
                document.getElementById(
                    'input-buscar-producto-movil'
                );

            if (!modal || !inputBuscar) {
                return;
            }

            if (modal.parentElement !== document.body) {
                document.body.appendChild(modal);
            }

            modal.style.zIndex = '9999';

            inputCodigoMovilActivo =
                inputCodigo;

            etiquetasFiltroProductosMovil = [];

            renderizarEtiquetasProductoMovil();

            modal.classList.remove('hidden');
            modal.classList.add('flex');

            inputBuscar.value = '';

            document.getElementById(
                'resultados-productos-movil'
            ).innerHTML = `
        <div class="p-6 text-center text-sm text-slate-400">
            Escribe para buscar un producto
        </div>
    `;

            setTimeout(
                function () {
                    inputBuscar.focus();
                },
                100
            );
        }


        function cerrarModalProductoMovil() {

            const modal =
                document.getElementById(
                    'modal-producto-movil'
                );

            if (!modal) {
                return;
            }

            modal.classList.add('hidden');
            modal.classList.remove('flex');

            etiquetasFiltroProductosMovil = [];

            renderizarEtiquetasProductoMovil();
            productoSeleccionadoModalMovil = null;

            const inputBuscar =
                document.getElementById(
                    'input-buscar-producto-movil'
                );

            const botonAgregar =
                document.getElementById(
                    'btn-agregar-producto-seleccionado-movil'
                );

            if (inputBuscar) {
                inputBuscar.disabled = false;
            }

            if (botonAgregar) {
                botonAgregar.classList.add('hidden');
            }

            inputCodigoMovilActivo = null;

            clearTimeout(
                temporizadorBusquedaMovil
            );
        }


        async function buscarProductosMovil() {

            const inputBuscar =
                document.getElementById(
                    'input-buscar-producto-movil'
                );

            const contenedor =
                document.getElementById(
                    'resultados-productos-movil'
                );

            if (!inputBuscar || !contenedor) {
                return;
            }

            const textoActual =
                String(
                    inputBuscar.value || ''
                ).trim();


            const terminos = [
                ...etiquetasFiltroProductosMovil
            ];


            if (textoActual) {
                terminos.push(textoActual);
            }


            if (terminos.length === 0) {

                contenedor.innerHTML = `
                        <div class="p-6 text-center text-sm text-slate-400">
                            Escribe un criterio de búsqueda
                        </div>
                    `;

                return;
            }


            contenedor.innerHTML = `
                    <div class="p-6 text-center text-sm text-slate-400">
                        Buscando...
                    </div>
                `;

            try {

                const params =
                    new URLSearchParams();


                params.set(
                    'tags',
                    terminos.join(',')
                );

                const response =
                    await fetch(
                        `/api/productos/buscar?${params.toString()}`,
                        {
                            headers: {
                                'Accept':
                                    'application/json'
                            }
                        }
                    );

                if (!response.ok) {
                    throw new Error(
                        `Error HTTP ${response.status}`
                    );
                }

                const data =
                    await response.json();

                if (
                    !Array.isArray(data) ||
                    data.length === 0
                ) {

                    contenedor.innerHTML = `
                    <div class="p-6 text-center text-sm text-slate-400">
                        No se encontraron productos
                    </div>
                `;

                    return;
                }

                contenedor.innerHTML = '';

                data.forEach(
                    function (producto) {

                        const codigo =
                            String(
                                producto.codigo ||
                                producto.codigo_st ||
                                producto.cod_st ||
                                ''
                            ).trim();

                        const descripcion =
                            String(
                                producto.descripcion ||
                                producto.nombre ||
                                ''
                            ).trim();

                        if (!codigo) {
                            return;
                        }

                        const opcion =
                            document.createElement('button');

                        opcion.type = 'button';

                        opcion.className =
                            'w-full text-left ' +
                            'px-4 py-4 ' +
                            'active:bg-slate-50 ' +
                            'transition-colors';

                        opcion.innerHTML = `
                        <div class="text-sm font-semibold text-slate-800">
                            ${escaparHtmlInventario(descripcion)}
                        </div>

                        <div class="mt-1 text-xs text-slate-400">
                            código: ${escaparHtmlInventario(codigo)}
                        </div>
                    `;

                        opcion.addEventListener(
                            'click',
                            async function () {

                                if (
                                    !inputCodigoMovilActivo
                                ) {
                                    return;
                                }

                                inputCodigoMovilActivo.value =
                                    codigo;

                                await consultarProductoInventario(
                                    inputCodigoMovilActivo
                                );

                                const fila =
                                    inputCodigoMovilActivo.closest('tr');

                                const inputDescripcion =
                                    fila?.querySelector('.inp-desc');

                                const descripcionSeleccionada =
                                    String(
                                        inputDescripcion?.value ||
                                        descripcion ||
                                        ''
                                    ).trim();

                                if (
                                    !descripcionSeleccionada ||
                                    descripcionSeleccionada ===
                                    'PRODUCTO NO ENCONTRADO'
                                ) {
                                    return;
                                }

                                mostrarProductoSeleccionadoMovil(
                                    codigo,
                                    descripcionSeleccionada
                                );

                            }
                        );

                        contenedor.appendChild(
                            opcion
                        );

                    }
                );

            } catch (error) {

                console.error(
                    'Error al buscar productos desde móvil:',
                    error
                );

                contenedor.innerHTML = `
                <div class="p-6 text-center text-sm text-rose-500">
                    No se pudo realizar la búsqueda
                </div>
            `;
            }
        }

        // =========================================================
        // ACCIONES DE ESCRITORIO
        // =========================================================

        const accionesHeaderInventario = document.getElementById('inventario-documento-header');
        const cerrarAccionesHeaderInventario = () => {
            document.getElementById('menu-acciones-escritorio')?.classList.add('hidden');
            document.getElementById('btn-menu-acciones-escritorio')?.setAttribute('aria-expanded', 'false');
        };
        accionesHeaderInventario?.addEventListener('click', evento => {
            if (evento.target.closest('.inventario-item')) cerrarAccionesHeaderInventario();
        });
        accionesHeaderInventario?.addEventListener('keydown', evento => {
            if (evento.key !== 'Escape') return;
            evento.preventDefault();
            evento.stopPropagation();
            cerrarAccionesHeaderInventario();
            document.getElementById('btn-menu-acciones-escritorio')?.focus();
        });
        accionesHeaderInventario?.addEventListener('focusout', evento => {
            if (!accionesHeaderInventario.contains(evento.relatedTarget)) cerrarAccionesHeaderInventario();
        });

        // Abrir / cerrar menú de acciones.
        document
            .getElementById(
                'btn-menu-acciones-escritorio'
            )
            ?.addEventListener(
                'click',
                function (e) {

                    e.stopPropagation();

                    const menu =
                        document.getElementById(
                            'menu-acciones-escritorio'
                        );

                    if (!menu) {
                        return;
                    }

                    const estaOculto =
                        menu.classList.contains(
                            'hidden'
                        );

                    menu.classList.toggle(
                        'hidden',
                        !estaOculto
                    );

                    this.setAttribute(
                        'aria-expanded',
                        String(estaOculto)
                    );

                }
            );


        // Importar productos.
        document
            .getElementById(
                'btn-importar-productos-escritorio'
            )
            ?.addEventListener(
                'click',
                function () {

                    document
                        .getElementById(
                            'menu-acciones-escritorio'
                        )
                        ?.classList.add('hidden');

                    document
                        .getElementById(
                            'btn-menu-acciones-escritorio'
                        )
                        ?.setAttribute(
                            'aria-expanded',
                            'false'
                        );

                    window.abrirImportadorInventario();

                }
            );


        // Vaciar lista.
        document
            .getElementById(
                'btn-vaciar-lista-escritorio'
            )
            ?.addEventListener(
                'click',
                async function () {

                    document
                        .getElementById(
                            'menu-acciones-escritorio'
                        )
                        ?.classList.add('hidden');

                    document
                        .getElementById(
                            'btn-menu-acciones-escritorio'
                        )
                        ?.setAttribute(
                            'aria-expanded',
                            'false'
                        );

                    await vaciarListaInventario();

                }
            );


        // Eliminar inventario.
        document
            .getElementById(
                'btn-eliminar-inventario-escritorio'
            )
            ?.addEventListener(
                'click',
                function () {

                    document
                        .getElementById(
                            'menu-acciones-escritorio'
                        )
                        ?.classList.add('hidden');

                    document
                        .getElementById(
                            'btn-menu-acciones-escritorio'
                        )
                        ?.setAttribute(
                            'aria-expanded',
                            'false'
                        );

                    eliminarInventario();

                }
            );



        // =========================================================
        // PEGADO MASIVO DE CÓDIGOS
        // =========================================================

        async function manejarPegadoCodigosInventario(e, inputActual) {

            const clipboardData = e.clipboardData || window.clipboardData;

            if (!clipboardData || !inputActual) {
                return;
            }

            const textoPegado = clipboardData.getData('text/plain');

            // Detectar pegado de varias filas o columnas de Excel.
            const esPegadoMasivo = /[\r\n\t]/.test(textoPegado);

            if (!esPegadoMasivo) {
                // El pegado de un solo código conserva su comportamiento normal.
                return;
            }

            e.preventDefault();
            e.stopPropagation();

            // Normalizar los códigos y conservar su orden original.
            const codigosPegados = textoPegado
                .split(/\r\n|\n|\r/)
                .map(linea => linea.split('\t')[0].trim())
                .filter(Boolean)
                .map(codigo => /^\d+$/.test(codigo)
                    ? codigo.padStart(6, '0')
                    : codigo
                );

            if (!codigosPegados.length) {
                return;
            }

            const tbody = document.getElementById('filas-tabla-inventario');

            if (!tbody) {
                return;
            }

            const filaInicial = inputActual.closest('tr');

            if (!filaInicial || !tbody.contains(filaInicial)) {
                return;
            }

            // Impedir que un pegado concurrente sobrescriba otra operación.
            if (tbody.dataset.procesandoPegado === 'true') {
                return;
            }

            tbody.dataset.procesandoPegado = 'true';

            try {

                // Preparar las filas de destino desde la celda seleccionada.
                let filaActual = filaInicial;
                const filasDestino = [];

                for (let i = 0; i < codigosPegados.length; i++) {

                    if (!filaActual) {
                        filaActual = agregarFilaInventario();
                    }

                    if (!filaActual) {
                        break;
                    }

                    filasDestino.push(filaActual);
                    filaActual = filaActual.nextElementSibling;
                }

                // Si no se pudieron preparar todas las filas, no continuar.
                if (filasDestino.length !== codigosPegados.length) {
                    mostrarNotificacionInventario(
                        'No se pudieron preparar todas las filas del pegado.',
                        'error'
                    );
                    return;
                }

                // Identificar duplicados dentro del propio pegado.
                const codigosUnicos = [...new Set(codigosPegados)];

                // Consultar todos los productos en una sola petición.
                const response = await fetch('/api/productos/buscar-lote', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        codigos: codigosUnicos
                    })
                });

                const resultado = await response.json();

                if (!response.ok) {
                    throw new Error(
                        resultado?.error || 'No se pudieron consultar los productos.'
                    );
                }

                // Indexar los productos por su código normalizado.
                const productosMap = new Map();

                for (const producto of Array.isArray(resultado) ? resultado : []) {

                    let codigo = String(
                        producto.codigo_st || producto.codigo || ''
                    ).trim();

                    if (/^\d+$/.test(codigo)) {
                        codigo = codigo.padStart(6, '0');
                    }

                    if (codigo) {
                        productosMap.set(codigo, producto);
                    }
                }

                // Evitar duplicados con códigos que estén fuera del rango destino.
                const filasDestinoSet = new Set(filasDestino);
                const codigosOcupados = new Set();

                tbody.querySelectorAll('tr').forEach(fila => {

                    if (filasDestinoSet.has(fila)) {
                        return;
                    }

                    const inputCodigo = fila.querySelector('.inp-codigo');
                    const codigo = String(inputCodigo?.value || '').trim();

                    if (codigo) {
                        codigosOcupados.add(
                            /^\d+$/.test(codigo) ? codigo.padStart(6, '0') : codigo
                        );
                    }
                });

                // Rellenar las filas respetando exactamente el orden pegado.
                let duplicados = 0;

                codigosPegados.forEach((codigo, indice) => {

                    const fila = filasDestino[indice];

                    const inputCodigo = fila.querySelector('.inp-codigo');
                    const inputDescripcion = fila.querySelector('.inp-desc');

                    if (!inputCodigo || !inputDescripcion) {
                        return;
                    }

                    // No insertar un código que ya exista fuera del rango pegado.
                    if (codigosOcupados.has(codigo)) {
                        inputCodigo.value = '';
                        inputDescripcion.value = '';
                        fila.dataset.codigo = '';
                        duplicados++;
                        return;
                    }

                    // Normalizar el código en la celda.
                    inputCodigo.value = codigo;
                    fila.dataset.codigo = codigo;

                    const producto = productosMap.get(codigo);

                    // Cargar la descripción o indicar que el producto no existe.
                    inputDescripcion.value = producto
                        ? String(producto.descripcion || '').trim()
                        : 'PRODUCTO NO ENCONTRADO';

                    // Evitar duplicados posteriores dentro del mismo pegado.
                    codigosOcupados.add(codigo);
                });

                // Sincronizar las vistas y los totales.
                if (typeof renderizarProductosMovil === 'function') {
                    renderizarProductosMovil();
                }

                recalcularTotalEmpaques();

                if (duplicados > 0) {
                    mostrarNotificacionInventario(
                        `${duplicados} código(s) duplicado(s) fueron omitidos.`
                    );
                }

            } catch (error) {

                console.error(
                    'Error al pegar códigos en el inventario:',
                    error
                );

                mostrarNotificacionInventario(
                    'No se pudieron cargar los códigos pegados.',
                    'error'
                );

            } finally {

                // Liberar el bloqueo aunque ocurra un error.
                delete tbody.dataset.procesandoPegado;
            }
        }

        function agregarFilaInventario(
            codigo = '',
            descripcion = '',
            cantidad = 0
        ) {

            const tbody =
                document.getElementById(
                    'filas-tabla-inventario'
                );

            if (!tbody) {
                return null;
            }

            const codigoNormalizado =
                String(codigo || '').trim();

            // No permitir duplicados.
            if (codigoNormalizado) {

                const existe =
                    Array.from(
                        tbody.querySelectorAll(
                            '.inp-codigo'
                        )
                    ).some(input =>
                        String(input.value || '')
                            .trim() === codigoNormalizado
                    );

                if (existe) {
                    return null;
                }

            }

            const tr =
                document.createElement('tr');

            tr.dataset.codigo =
                codigoNormalizado;

            tr.dataset.cantidadAlmacen =
                String(cantidad ?? 0);

            tr.dataset.cantidadPisoVentas =
                '0';

            tr.innerHTML = `
        <td
            class="border border-slate-200
                    p-0 celda-interactiva relative"
        >

            <input
                type="text"
                autocomplete="off"
                spellcheck="false"
                inputmode="numeric"
                value="${escaparHtmlInventario(codigoNormalizado)}"
                class="inp-codigo w-full
                        px-2 py-1.5
                        border-0
                        text-xs font-normal
                        uppercase
                        focus:bg-white
                        focus:outline-none
                        bg-transparent"
            >

        </td>


        <td
            class="border border-slate-200
                    p-0 celda-interactiva relative"
        >

            <input
                type="text"
                readonly
                tabindex="-1"
                value="${escaparHtmlInventario(descripcion)}"
                class="inp-desc w-full
                        px-2 py-1.5
                        bg-slate-50
                        text-xs font-normal
                        text-slate-600
                        focus:outline-none
                        cursor-default
                        border-0"
            >

        </td>


        <td
            class="border border-slate-200
                    p-0 celda-interactiva relative"
        >

            <input
                type="text"
                inputmode="decimal"
                autocomplete="off"
                value="${cantidad}"
                data-valor-anterior="${cantidad}"
                class="inp-cantidad
                        text-right
                        w-full
                        px-2 py-1.5
                        border-0
                        text-xs font-normal
                        focus:bg-white
                        focus:outline-none
                        bg-transparent"
            >

        </td>


        ${!esProvisionalInventario || esCreadorInventario ? `
        <td
            class="border border-slate-200
                    p-0 text-center
                    bg-slate-50/50"
        >

            <button
                type="button"
                class="btn-eliminar-fila
                        w-full h-full
                        text-slate-400
                        hover:text-rose-600
                        transition py-1.5"
                title="Eliminar producto"
            >
                <i class="fa-solid fa-trash-can text-xs"></i>
            </button>

        </td>
        ` : ''}
        `;

            tbody.appendChild(tr);

            configurarFilaInventario(tr);

            return tr;
        }


        function escaparHtmlInventario(valor) {

            return String(valor ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');

        }

        function configurarFilaInventario(tr) {

            if (!tr) {
                return;
            }

            const inputCantidad =
                tr.querySelector(
                    '.inp-cantidad'
                );

            const inputCodigo =
                tr.querySelector(
                    '.inp-codigo'
                );

            // ---------------------------------------------------------
            // CANTIDAD
            // ---------------------------------------------------------

            if (inputCantidad) {

                /*
                 * Evitar cantidades como:
                 * 01
                 * 02
                 * 03
                 *
                 * Si el campo contiene únicamente 0 y el usuario
                 * comienza escribiendo un número distinto de cero,
                 * reemplazamos directamente ese 0.
                 */
                inputCantidad.addEventListener(
                    'keydown',
                    function (e) {

                        const valorActual =
                            String(
                                inputCantidad.value || ''
                            ).trim();

                        /*
                         * Si la cantidad actual es exactamente 0
                         * y se escribe un dígito del 1 al 9,
                         * eliminamos el 0 antes de que el navegador
                         * inserte el nuevo número.
                         */
                        if (
                            valorActual === '0' &&
                            /^[1-9]$/.test(e.key)
                        ) {
                            inputCantidad.value = '';

                            return;
                        }

                        /*
                         * Evitar 00, 000, etc.
                         */
                        if (
                            valorActual === '0' &&
                            e.key === '0'
                        ) {
                            e.preventDefault();

                            return;
                        }

                    }
                );

                inputCantidad.addEventListener(
                    'input',
                    function () {

                        recalcularTotalEmpaques();

                    }
                );

                inputCantidad.addEventListener(
                    'blur',
                    function () {

                        validarCantidadInventario(
                            inputCantidad
                        );

                    }
                );

                // ---------------------------------------------------------
                // ENTER EN CANTIDAD
                // ---------------------------------------------------------

                if (inputCantidad) {

                    inputCantidad.addEventListener(
                        'keydown',
                        function (e) {

                            if (e.key !== 'Enter') {
                                return;
                            }

                            e.preventDefault();

                            /*
                             * Evita que analisis-interaccion.js
                             * procese nuevamente este Enter.
                             */
                            e.stopPropagation();

                            /*
                             * Validar y normalizar cantidad.
                             */
                            validarCantidadInventario(
                                inputCantidad
                            );

                            /*
                             * Salimos del modo edición.
                             */
                            inputCantidad.blur();

                            /*
                             * Buscar únicamente una fila siguiente
                             * que ya exista.
                             *
                             * NO se crea ninguna fila nueva.
                             */
                            const siguienteFila =
                                tr.nextElementSibling;

                            /*
                             * Si no existe una siguiente fila,
                             * permanecemos en la fila actual.
                             */
                            if (!siguienteFila) {
                                return;
                            }

                            /*
                             * La siguiente fila debe tener un código
                             * ya establecido.
                             */
                            const siguienteCodigo =
                                siguienteFila.querySelector(
                                    '.inp-codigo'
                                );

                            const codigo =
                                String(
                                    siguienteCodigo?.value || ''
                                ).trim();

                            /*
                             * Si la siguiente fila no tiene código,
                             * no avanzamos.
                             */
                            if (!codigo) {
                                return;
                            }

                            /*
                             * Buscar la celda CANTIDAD de la
                             * siguiente fila.
                             */
                            const siguienteCantidad =
                                siguienteFila.querySelector(
                                    '.inp-cantidad'
                                );

                            if (!siguienteCantidad) {
                                return;
                            }

                            /*
                            * Resaltar la nueva fila activa.
                            */
                            resaltarFilaInventario(
                                siguienteFila
                            );

                            /*
                             * Enfocar la cantidad de la siguiente fila.
                             */
                            if (
                                typeof window.enfocarYSombrearCelda ===
                                'function'
                            ) {
                                window.enfocarYSombrearCelda(
                                    siguienteCantidad
                                );
                            }

                            siguienteCantidad.focus();

                            try {
                                siguienteCantidad.select();
                            } catch (_) { }

                            // ---------------------------------------------------------
                            // RESALTAR FILA ACTIVA
                            // ---------------------------------------------------------

                            /*
                             * Quitar el resaltado de cualquier otra fila.
                             */
                            document
                                .querySelectorAll('#filas-tabla-inventario tr')
                                .forEach(function (fila) {

                                    fila.classList.remove(
                                        'bg-slate-200'
                                    );

                                });

                            /*
                             * Resaltar suavemente la fila que estamos editando.
                             */
                            siguienteFila.classList.add(
                                'bg-slate-200'
                            );

                        }
                    );

                }
            }
            function resaltarFilaInventario(fila) {

                if (!fila) {
                    return;
                }

                /*
                 * Quitar el resaltado anterior.
                 */
                document
                    .querySelectorAll('#filas-tabla-inventario tr')
                    .forEach(function (otraFila) {

                        otraFila.classList.remove(
                            'bg-slate-200'
                        );

                    });

                /*
                 * Resaltar la fila activa.
                 */
                fila.classList.add(
                    'bg-slate-200'
                );
            }


            // ---------------------------------------------------------
            // CÓDIGO
            // ---------------------------------------------------------

            if (inputCodigo) {

                inputCodigo.addEventListener(
                    'keydown',
                    async function (e) {

                        if (e.key !== 'Enter') {
                            return;
                        }

                        e.preventDefault();

                        /*
                         * IMPORTANTE:
                         * Evita que el Enter continúe hasta
                         * analisis-interaccion.js y se procese
                         * dos veces.
                         */
                        e.stopPropagation();

                        if (
                            typeof window.consultarProductoInventario ===
                            'function'
                        ) {

                            await window.consultarProductoInventario(
                                inputCodigo
                            );

                        }

                        /*
                         * Después de consultar el producto,
                         * pasamos directamente a CANTIDAD
                         * de esta misma fila.
                         */
                        const tdCantidad =
                            tr.querySelector(
                                '.inp-cantidad'
                            )?.closest('td');

                        if (!tdCantidad) {
                            return;
                        }

                        /*
                         * Quitamos el modo edición del código.
                         */
                        inputCodigo.blur();

                        /*
                         * Actualizamos la selección visual
                         * utilizando la API existente.
                         */
                        if (
                            typeof window.enfocarYSombrearCelda ===
                            'function'
                        ) {
                            window.enfocarYSombrearCelda(
                                tdCantidad.querySelector(
                                    '.inp-cantidad'
                                )
                            );
                        }

                        /*
                         * Entramos directamente en edición
                         * de CANTIDAD.
                         */
                        if (
                            typeof window.iniciarEdicion ===
                            'function'
                        ) {
                            window.iniciarEdicion(
                                tdCantidad.querySelector(
                                    '.inp-cantidad'
                                )
                            );
                        }

                    }
                );

            }

            window.consultarProductoInventario =
                async function (
                    inputCodigo
                ) {

                    const tr =
                        inputCodigo.closest('tr');

                    const inputDescripcion =
                        tr.querySelector(
                            '.inp-desc'
                        );

                    let codigo =
                        String(
                            inputCodigo.value || ''
                        ).trim();

                    if (!codigo) {

                        inputDescripcion.value = '';

                        return;

                    }


                    // Normalización igual que Análisis:
                    // códigos numéricos -> 6 dígitos.
                    if (/^\d+$/.test(codigo)) {

                        codigo =
                            codigo.padStart(
                                6,
                                '0'
                            );

                        inputCodigo.value =
                            codigo;

                    }


                    // Evitar duplicados.
                    const existe =
                        Array.from(
                            document.querySelectorAll(
                                '.inp-codigo'
                            )
                        ).some(input =>
                            input !== inputCodigo &&
                            String(input.value || '')
                                .trim() === codigo
                        );

                    if (existe) {

                        mostrarNotificacionInventario(
                            'Ese producto ya está en el inventario.'
                        );

                        inputCodigo.value = '';

                        inputDescripcion.value = '';

                        return;

                    }


                    try {

                        const response =
                            await fetch(
                                `/api/productos/buscar-codigo/${encodeURIComponent(codigo)}`
                            );

                        const data =
                            await response.json()
                                .catch(() => ({}));


                        if (
                            !response.ok ||
                            !data ||
                            !data.descripcion
                        ) {

                            inputDescripcion.value =
                                'PRODUCTO NO ENCONTRADO';

                            return;

                        }


                        inputCodigo.value =
                            codigo;

                        inputDescripcion.value =
                            data.descripcion;

                        tr.dataset.codigo =
                            codigo;

                    } catch (error) {

                        console.error(
                            'Error consultando producto:',
                            error
                        );

                        mostrarNotificacionInventario(
                            'No se pudo consultar el producto.'
                        );

                    }

                };
        }

        // =========================================================
        // PEGADO MASIVO DELEGADO
        // =========================================================

        const tbodyInventario = document.getElementById(
            'filas-tabla-inventario'
        );

        if (tbodyInventario) {

            // Un único listener funciona también con filas creadas dinámicamente.
            tbodyInventario.addEventListener('paste', function (e) {

                const inputCodigo = e.target.closest('.inp-codigo');

                // Ignorar pegados que no procedan de una celda de código.
                if (!inputCodigo || !tbodyInventario.contains(inputCodigo)) {
                    return;
                }

                // Procesar el pegado desde la celda que recibió el evento.
                manejarPegadoCodigosInventario(e, inputCodigo);

            });
        }

        // =========================================================
        // IMPORTADOR DE PRODUCTOS
        // =========================================================

        let clasificacionInventario = [];


        window.abrirImportadorInventario =
            async function () {

                const modal =
                    document.getElementById(
                        'modal-importar-inventario'
                    );

                const estadoCarga =
                    document.getElementById(
                        'estado-carga-clasificacion-inventario'
                    );

                if (!modal) {
                    return;
                }

                /*
                 * Abrimos inmediatamente el modal para que
                 * el usuario vea que la acción respondió.
                 */
                modal.classList.remove(
                    'hidden'
                );

                /*
                 * Mostrar indicador de carga.
                 */
                estadoCarga?.classList.remove(
                    'hidden'
                );

                try {

                    /*
                     * Cargar proveedores si todavía no están
                     * disponibles.
                     */
                    if (
                        !Array.isArray(
                            window.proveedoresInventario
                        )
                    ) {

                        await cargarProveedoresInventario();

                    }

                    /*
                     * Intentar preseleccionar el proveedor
                     * asociado a la lista.
                     */
                    const proveedorPreseleccionado =
                        await preseleccionarProveedorInventarioPorNombre();

                    /*
                     * Si no existe proveedor asociado,
                     * cargar la clasificación global.
                     */
                    if (!proveedorPreseleccionado) {

                        await seleccionarProveedorInventario(
                            ''
                        );

                    }

                } catch (error) {

                    console.error(
                        'Error inicializando importador:',
                        error
                    );

                } finally {

                    /*
                     * La clasificación ya terminó de cargar.
                     * Ocultar el indicador.
                     */
                    estadoCarga?.classList.add(
                        'hidden'
                    );

                }

            };

        window.cerrarImportadorInventario =
            function () {

                const modal =
                    document.getElementById(
                        'modal-importar-inventario'
                    );

                modal?.classList.add(
                    'hidden'
                );

            };


        async function cargarProveedoresInventario() {

            const input =
                document.getElementById(
                    'buscar-proveedor-inventario'
                );

            const dropdown =
                document.getElementById(
                    'opciones-proveedor-inventario'
                );

            if (!input || !dropdown) {
                return;
            }

            try {

                const response =
                    await fetch(
                        '/api/proveedores'
                    );

                if (!response.ok) {
                    throw new Error(
                        'No se pudieron cargar los proveedores.'
                    );
                }

                const proveedores =
                    await response.json();

                /*
                 * Guardamos la lista en memoria para que el
                 * filtrado sea instantáneo y no haga una petición
                 * al servidor por cada letra escrita.
                 */
                window.proveedoresInventario =
                    Array.isArray(proveedores)
                        ? proveedores
                        : [];

                renderizarProveedoresInventario(
                    window.proveedoresInventario
                );

            } catch (error) {

                console.error(
                    'Error cargando proveedores:',
                    error
                );

                mostrarNotificacionInventario(
                    'No se pudieron cargar los proveedores.'
                );

            }

        }

        let indiceProveedorInventario = -1;

        // =========================================================
        // PRESELECCIONAR PROVEEDOR DE LA LISTA
        // =========================================================

        async function preseleccionarProveedorInventarioPorNombre() {

            const inventarioApp =
                document.getElementById(
                    'inventario-app'
                );

            const nombreLista =
                String(
                    inventarioApp?.dataset.proveedorNombre || ''
                ).trim();

            if (!nombreLista) {
                return false;
            }

            if (
                !Array.isArray(
                    window.proveedoresInventario
                )
            ) {
                return false;
            }

            const normalizar =
                function (texto) {

                    return String(
                        texto || ''
                    )
                        .normalize('NFD')
                        .replace(
                            /[\u0300-\u036f]/g,
                            ''
                        )
                        .toLowerCase()
                        .trim();

                };

            const proveedor =
                window.proveedoresInventario.find(
                    function (item) {

                        return (
                            normalizar(
                                item?.nombre
                            ) ===
                            normalizar(
                                nombreLista
                            )
                        );

                    }
                );

            /*
             * Si la lista antigua tiene un nombre que ya
             * no corresponde a un proveedor, no forzamos
             * una selección incorrecta.
             */
            if (!proveedor) {
                return false;
            }

            await seleccionarProveedorVisualInventario(
                proveedor.id,
                proveedor.nombre || ''
            );

            return true;

        }

        /*
         * =========================================================
         * RENDERIZAR PROVEEDORES
         * =========================================================
         */
        function renderizarProveedoresInventario(
            proveedores
        ) {

            const dropdown =
                document.getElementById(
                    'opciones-proveedor-inventario'
                );

            if (!dropdown) {
                return;
            }

            dropdown.innerHTML = '';

            /*
             * Opción para limpiar la selección.
             */
            const opcionVacia =
                document.createElement('div');

            opcionVacia.textContent =
                '-- Seleccionar Proveedor --';

            opcionVacia.className =
                'px-4 py-2.5 text-sm text-slate-400 ' +
                'hover:bg-slate-50 cursor-pointer ' +
                'border-b border-slate-100';

            opcionVacia.addEventListener(
                'click',
                function () {
                    seleccionarProveedorVisualInventario(
                        '',
                        ''
                    );
                }
            );

            dropdown.appendChild(
                opcionVacia
            );


            /*
             * Proveedores.
             */
            proveedores.forEach(
                proveedor => {

                    const opcion =
                        document.createElement('div');

                    opcion.className =
                        'opcion-prov-inventario ' +
                        'px-4 py-2.5 ' +
                        'text-sm text-slate-700 ' +
                        'hover:bg-indigo-50 ' +
                        'hover:text-indigo-600 ' +
                        'cursor-pointer';

                    opcion.dataset.id =
                        proveedor.id;

                    opcion.dataset.nombre =
                        proveedor.nombre || '';

                    opcion.textContent =
                        proveedor.nombre || '';

                    opcion.addEventListener(
                        'click',
                        function () {

                            seleccionarProveedorVisualInventario(
                                proveedor.id,
                                proveedor.nombre || ''
                            );

                        }
                    );

                    dropdown.appendChild(
                        opcion
                    );

                }
            );

        }


        /*
         * =========================================================
         * MOSTRAR PROVEEDORES
         * =========================================================
         */
        function mostrarOpcionesProveedorInventario() {

            const input =
                document.getElementById(
                    'buscar-proveedor-inventario'
                );

            const dropdown =
                document.getElementById(
                    'opciones-proveedor-inventario'
                );

            if (!input || !dropdown) {
                return;
            }

            dropdown.classList.remove(
                'hidden'
            );

            filtrarProveedoresInventario();
        }


        /*
         * =========================================================
         * FILTRAR PROVEEDORES
         * =========================================================
         */
        function filtrarProveedoresInventario() {

            const input =
                document.getElementById(
                    'buscar-proveedor-inventario'
                );

            const dropdown =
                document.getElementById(
                    'opciones-proveedor-inventario'
                );

            if (!input || !dropdown) {
                return;
            }

            const filtro =
                input.value
                    .toLowerCase()
                    .trim();

            const opciones =
                dropdown.querySelectorAll(
                    '.opcion-prov-inventario'
                );

            indiceProveedorInventario = -1;

            opciones.forEach(
                opcion => {

                    const nombre =
                        String(
                            opcion.dataset.nombre || ''
                        ).toLowerCase();

                    opcion.classList.toggle(
                        'hidden',
                        !nombre.includes(filtro)
                    );

                }
            );

            dropdown.classList.remove(
                'hidden'
            );

        }


        /*
         * =========================================================
         * NAVEGACIÓN CON TECLADO
         * =========================================================
         */
        function navegarProveedoresInventario(e) {

            const dropdown =
                document.getElementById(
                    'opciones-proveedor-inventario'
                );

            if (!dropdown) {
                return;
            }

            const opciones =
                Array.from(
                    dropdown.querySelectorAll(
                        '.opcion-prov-inventario:not(.hidden)'
                    )
                );

            if (
                e.key === 'ArrowDown'
            ) {

                e.preventDefault();

                if (!opciones.length) {
                    return;
                }

                indiceProveedorInventario =
                    Math.min(
                        indiceProveedorInventario + 1,
                        opciones.length - 1
                    );

                resaltarProveedorInventario(
                    opciones
                );

                return;
            }

            if (
                e.key === 'ArrowUp'
            ) {

                e.preventDefault();

                if (!opciones.length) {
                    return;
                }

                indiceProveedorInventario =
                    Math.max(
                        indiceProveedorInventario - 1,
                        0
                    );

                resaltarProveedorInventario(
                    opciones
                );

                return;
            }

            if (
                e.key === 'Enter'
            ) {

                if (
                    !dropdown.classList.contains('hidden') &&
                    indiceProveedorInventario >= 0 &&
                    opciones[indiceProveedorInventario]
                ) {

                    e.preventDefault();

                    opciones[
                        indiceProveedorInventario
                    ].click();

                }

                return;
            }

            if (
                e.key === 'Escape'
            ) {

                dropdown.classList.add(
                    'hidden'
                );

            }

        }


        /*
         * =========================================================
         * RESALTAR OPCIÓN ACTIVA
         * =========================================================
         */
        function resaltarProveedorInventario(
            opciones
        ) {

            opciones.forEach(
                opcion => {

                    opcion.classList.remove(
                        'bg-slate-100',
                        'text-slate-900',
                        'font-semibold'
                    );

                }
            );

            if (
                opciones[
                indiceProveedorInventario
                ]
            ) {

                const opcion =
                    opciones[
                    indiceProveedorInventario
                    ];

                opcion.classList.add(
                    'bg-slate-100',
                    'text-slate-900',
                    'font-semibold'
                );

                opcion.scrollIntoView({
                    block: 'nearest'
                });

            }

        }


        /*
         * =========================================================
         * SELECCIONAR PROVEEDOR
         * =========================================================
         */
        async function seleccionarProveedorVisualInventario(
            id,
            nombre
        ) {

            const input =
                document.getElementById(
                    'buscar-proveedor-inventario'
                );

            const inputId =
                document.getElementById(
                    'inventario-proveedor'
                );

            const dropdown =
                document.getElementById(
                    'opciones-proveedor-inventario'
                );

            const btnLimpiar =
                document.getElementById(
                    'btn-limpiar-proveedor-inventario'
                );

            if (inputId) {
                inputId.value = id || '';
            }

            if (input) {
                input.value =
                    id
                        ? nombre
                        : '';

                input.readOnly =
                    !!id;

                input.classList.toggle(
                    'bg-slate-100',
                    !!id
                );

                input.classList.toggle(
                    'cursor-default',
                    !!id
                );
            }

            if (btnLimpiar) {
                btnLimpiar.classList.toggle(
                    'hidden',
                    !id
                );
            }

            if (dropdown) {
                dropdown.classList.add(
                    'hidden'
                );
            }

            indiceProveedorInventario = -1;

            /*
             * Conservamos toda la lógica existente
             * de Inventario para cargar la clasificación.
             */
            await seleccionarProveedorInventario(
                id
            );

        }


        /*
         * =========================================================
         * LIMPIAR PROVEEDOR
         * =========================================================
         */
        async function limpiarProveedorInventario() {

            await seleccionarProveedorVisualInventario(
                '',
                ''
            );

        }


        async function seleccionarProveedorInventario(
            proveedorId
        ) {

            clasificacionInventario = [];

            limpiarFiltrosInventario();

            try {

                /*
                 * Con proveedor:
                 * carga solamente su clasificación.
                 *
                 * Sin proveedor:
                 * carga la clasificación global.
                 */
                const url = proveedorId
                    ? `/api/clasificacion?proveedor_id=${encodeURIComponent(proveedorId)}`
                    : '/api/clasificacion';

                const response =
                    await fetch(url);

                if (!response.ok) {
                    throw new Error(
                        'No se pudo cargar la clasificación.'
                    );
                }

                clasificacionInventario =
                    await response.json();

                /*
                 * Cargar todas las clasificaciones disponibles.
                 */
                poblarOpcionesInventario(
                    'departamento',
                    obtenerValoresClasificacion(
                        'departamento'
                    ),
                    'Todos los departamentos'
                );

                poblarOpcionesInventario(
                    'grupo',
                    obtenerValoresClasificacion(
                        'grupo'
                    ),
                    'Todos los grupos'
                );

                poblarOpcionesInventario(
                    'subgrupo',
                    obtenerValoresClasificacion(
                        'subgrupo'
                    ),
                    'Todos los subgrupos'
                );

                poblarOpcionesInventario(
                    'marca',
                    obtenerValoresClasificacion(
                        'marca'
                    ),
                    'Todas las marcas'
                );

                /*
                 * Los cuatro filtros quedan disponibles.
                 */
                habilitarBuscadorInventario(
                    'buscar-departamento-inventario'
                );

                habilitarBuscadorInventario(
                    'buscar-grupo-inventario'
                );

                habilitarBuscadorInventario(
                    'buscar-subgrupo-inventario'
                );

                habilitarBuscadorInventario(
                    'buscar-marca-inventario'
                );

            } catch (error) {

                console.error(
                    'Error cargando clasificación:',
                    error
                );

                mostrarNotificacionInventario(
                    proveedorId
                        ? 'No se pudo cargar la clasificación del proveedor.'
                        : 'No se pudo cargar la clasificación general.'
                );

            }

        }


        function obtenerValoresClasificacion(
            campo
        ) {

            return [
                ...new Set(
                    clasificacionInventario
                        .map(item =>
                            item?.[campo]
                        )
                        .filter(
                            valor =>
                                valor !== null &&
                                valor !== undefined &&
                                String(valor).trim() !== ''
                        )
                        .map(
                            valor =>
                                String(valor).trim()
                        )
                )
            ].sort(
                (a, b) =>
                    a.localeCompare(
                        b,
                        'es',
                        {
                            sensitivity: 'base'
                        }
                    )
            );

        }


        function poblarOpcionesInventario(
            tipo,
            valores,
            etiqueta
        ) {

            const mapa = {
                departamento: {
                    contenedor: 'opciones-departamento-inventario',
                    clase: 'opcion-departamento-inventario'
                },
                grupo: {
                    contenedor: 'opciones-grupo-inventario',
                    clase: 'opcion-grupo-inventario'
                },
                subgrupo: {
                    contenedor: 'opciones-subgrupo-inventario',
                    clase: 'opcion-subgrupo-inventario'
                },
                marca: {
                    contenedor: 'opciones-marca-inventario',
                    clase: 'opcion-marca-inventario'
                }
            };

            const config = mapa[tipo];

            if (!config) {
                return;
            }

            const container =
                document.getElementById(
                    config.contenedor
                );

            if (!container) {
                return;
            }

            container.innerHTML = '';

            /*
             * Primera opción: todos.
             */
            const opcionTodos =
                document.createElement('div');

            opcionTodos.textContent =
                etiqueta;

            opcionTodos.className =
                'px-4 py-2 text-sm text-slate-400 ' +
                'hover:bg-slate-50 cursor-pointer ' +
                'border-b border-slate-100';

            opcionTodos.dataset.valor = '';

            opcionTodos.addEventListener(
                'click',
                function () {

                    seleccionarFiltroInventario(
                        tipo,
                        '',
                        ''
                    );

                }
            );

            container.appendChild(
                opcionTodos
            );


            /*
             * Opciones reales.
             */
            valores.forEach(
                valor => {

                    const opcion =
                        document.createElement('div');

                    opcion.className =
                        `${config.clase} ` +
                        'px-4 py-2 text-sm ' +
                        'text-slate-700 ' +
                        'hover:bg-blue-50 ' +
                        'hover:text-blue-600 ' +
                        'cursor-pointer';

                    opcion.dataset.valor =
                        valor;

                    opcion.dataset.nombre =
                        String(valor).toLowerCase();

                    opcion.textContent =
                        valor;

                    opcion.addEventListener(
                        'click',
                        function () {

                            seleccionarFiltroInventario(
                                tipo,
                                valor,
                                valor
                            );

                        }
                    );

                    container.appendChild(
                        opcion
                    );

                }
            );

        }


        /*
         * =========================================================
         * SELECCIONAR FILTRO
         * =========================================================
         */
        function seleccionarFiltroInventario(
            tipo,
            valor,
            etiqueta
        ) {

            const mapa = {
                departamento: {
                    hidden: 'inventario-departamento',
                    input: 'buscar-departamento-inventario',
                    opciones: 'opciones-departamento-inventario'
                },
                grupo: {
                    hidden: 'inventario-grupo',
                    input: 'buscar-grupo-inventario',
                    opciones: 'opciones-grupo-inventario'
                },
                subgrupo: {
                    hidden: 'inventario-subgrupo',
                    input: 'buscar-subgrupo-inventario',
                    opciones: 'opciones-subgrupo-inventario'
                },
                marca: {
                    hidden: 'inventario-marca',
                    input: 'buscar-marca-inventario',
                    opciones: 'opciones-marca-inventario'
                }
            };

            const config = mapa[tipo];

            if (!config) {
                return;
            }

            const hidden =
                document.getElementById(
                    config.hidden
                );

            const input =
                document.getElementById(
                    config.input
                );

            const opciones =
                document.getElementById(
                    config.opciones
                );

            if (hidden) {
                hidden.value = valor || '';
            }

            if (input) {
                input.value =
                    valor
                        ? etiqueta
                        : '';

                input.disabled =
                    false;
            }

            opciones?.classList.add(
                'hidden'
            );


            /*
             * Cascada.
             */
            if (tipo === 'departamento') {

                limpiarGrupoInventario();

                // Actualiza los grupos según el departamento.
                poblarGruposInventario();

                habilitarBuscadorInventario(
                    'buscar-grupo-inventario'
                );

                // Actualiza también los subgrupos disponibles.
                poblarSubgruposInventario();

                habilitarBuscadorInventario(
                    'buscar-subgrupo-inventario'
                );

                actualizarMarcasInventario();

                return;
            }


            if (tipo === 'grupo') {

                limpiarSubgrupoInventario();

                // Actualiza los subgrupos según
                // departamento + grupo seleccionados.
                poblarSubgruposInventario();

                habilitarBuscadorInventario(
                    'buscar-subgrupo-inventario'
                );

                actualizarMarcasInventario();

                return;
            }


            if (tipo === 'subgrupo') {

                actualizarMarcasInventario();

                return;
            }

        }


        /*
         * =========================================================
         * HABILITAR BUSCADOR
         * =========================================================
         */
        function habilitarBuscadorInventario(
            id
        ) {

            const input =
                document.getElementById(id);

            if (!input) {
                return;
            }

            input.disabled = false;

            input.classList.remove(
                'bg-slate-100'
            );

            input.classList.add(
                'bg-white'
            );

        }

        function activarSelectorInventario(id, tipo) {
            const input =
                document.getElementById(id);

            if (!input) {
                return;
            }

            input.addEventListener(
                'click',
                function () {

                    if (input.disabled) {
                        return;
                    }

                    mostrarOpcionesInventario(tipo);
                }
            );
        }



        /*
         * =========================================================
         * DESHABILITAR BUSCADOR
         * =========================================================
         */
        function deshabilitarBuscadorInventario(
            id
        ) {

            const input =
                document.getElementById(id);

            if (!input) {
                return;
            }

            input.disabled = true;

            input.value = '';

            input.classList.remove(
                'bg-white'
            );

            input.classList.add(
                'bg-slate-100'
            );

        }


        /*
         * =========================================================
         * LIMPIAR FILTROS
         * =========================================================
         */
        function limpiarFiltrosInventario() {

            const configuraciones = [
                {
                    hidden: 'inventario-departamento',
                    input: 'buscar-departamento-inventario',
                    opciones: 'opciones-departamento-inventario'
                },
                {
                    hidden: 'inventario-grupo',
                    input: 'buscar-grupo-inventario',
                    opciones: 'opciones-grupo-inventario'
                },
                {
                    hidden: 'inventario-subgrupo',
                    input: 'buscar-subgrupo-inventario',
                    opciones: 'opciones-subgrupo-inventario'
                },
                {
                    hidden: 'inventario-marca',
                    input: 'buscar-marca-inventario',
                    opciones: 'opciones-marca-inventario'
                }
            ];

            configuraciones.forEach(
                config => {

                    const hidden =
                        document.getElementById(
                            config.hidden
                        );

                    const input =
                        document.getElementById(
                            config.input
                        );

                    const opciones =
                        document.getElementById(
                            config.opciones
                        );

                    if (hidden) {
                        hidden.value = '';
                    }

                    if (input) {
                        input.value = '';
                    }

                    opciones?.classList.add(
                        'hidden'
                    );

                }
            );

            deshabilitarBuscadorInventario(
                'buscar-departamento-inventario'
            );

            deshabilitarBuscadorInventario(
                'buscar-grupo-inventario'
            );

            deshabilitarBuscadorInventario(
                'buscar-subgrupo-inventario'
            );

            deshabilitarBuscadorInventario(
                'buscar-marca-inventario'
            );

        }


        function actualizarGruposInventario() {

            poblarGruposInventario();

        }


        function poblarGruposInventario() {

            const departamento =
                document.getElementById(
                    'inventario-departamento'
                )?.value || '';

            const registros =
                clasificacionInventario.filter(
                    item =>
                        !departamento ||
                        item.departamento === departamento
                );

            const valores = [
                ...new Set(
                    registros
                        .map(item => item.grupo)
                        .filter(Boolean)
                )
            ].sort(
                (a, b) =>
                    a.localeCompare(
                        b,
                        'es',
                        { sensitivity: 'base' }
                    )
            );

            poblarOpcionesInventario(
                'grupo',
                valores,
                'Todos los grupos'
            );

        }


        function poblarSubgruposInventario() {

            const departamento =
                document.getElementById(
                    'inventario-departamento'
                )?.value || '';

            const grupo =
                document.getElementById(
                    'inventario-grupo'
                )?.value || '';

            const registros =
                clasificacionInventario.filter(
                    item =>
                        (!departamento ||
                            item.departamento === departamento) &&
                        (!grupo ||
                            item.grupo === grupo)
                );

            const valores = [
                ...new Set(
                    registros
                        .map(item => item.subgrupo)
                        .filter(Boolean)
                )
            ].sort(
                (a, b) =>
                    a.localeCompare(
                        b,
                        'es',
                        { sensitivity: 'base' }
                    )
            );

            poblarOpcionesInventario(
                'subgrupo',
                valores,
                'Todos los subgrupos'
            );

        }


        function actualizarMarcasInventario() {

            const departamento =
                document.getElementById(
                    'inventario-departamento'
                )?.value || '';

            const grupo =
                document.getElementById(
                    'inventario-grupo'
                )?.value || '';

            const subgrupo =
                document.getElementById(
                    'inventario-subgrupo'
                )?.value || '';

            const registros =
                clasificacionInventario.filter(
                    item =>
                        (!departamento ||
                            item.departamento === departamento) &&
                        (!grupo ||
                            item.grupo === grupo) &&
                        (!subgrupo ||
                            item.subgrupo === subgrupo)
                );

            const valores = [
                ...new Set(
                    registros
                        .map(item => item.marca)
                        .filter(Boolean)
                )
            ].sort(
                (a, b) =>
                    a.localeCompare(
                        b,
                        'es',
                        { sensitivity: 'base' }
                    )
            );

            poblarOpcionesInventario(
                'marca',
                valores,
                'Todas las marcas'
            );

            habilitarBuscadorInventario(
                'buscar-marca-inventario'
            );

        }

        function filtrarOpcionesInventario(
            tipo
        ) {

            const mapa = {
                departamento: {
                    input: 'buscar-departamento-inventario',
                    opciones: 'opciones-departamento-inventario',
                    clase: 'opcion-departamento-inventario'
                },
                grupo: {
                    input: 'buscar-grupo-inventario',
                    opciones: 'opciones-grupo-inventario',
                    clase: 'opcion-grupo-inventario'
                },
                subgrupo: {
                    input: 'buscar-subgrupo-inventario',
                    opciones: 'opciones-subgrupo-inventario',
                    clase: 'opcion-subgrupo-inventario'
                },
                marca: {
                    input: 'buscar-marca-inventario',
                    opciones: 'opciones-marca-inventario',
                    clase: 'opcion-marca-inventario'
                }
            };

            const config = mapa[tipo];

            if (!config) {
                return;
            }

            const input =
                document.getElementById(
                    config.input
                );

            const dropdown =
                document.getElementById(
                    config.opciones
                );

            if (!input || !dropdown) {
                return;
            }

            const texto =
                input.value
                    .toLowerCase()
                    .trim();

            dropdown.classList.remove(
                'hidden'
            );

            dropdown
                .querySelectorAll(
                    `.${config.clase}`
                )
                .forEach(
                    opcion => {

                        const nombre =
                            opcion.dataset.nombre || '';

                        opcion.classList.toggle(
                            'hidden',
                            !nombre.includes(texto)
                        );

                    }
                );

        }


        /*
         * =========================================================
         * MOSTRAR OPCIONES
         * =========================================================
         */
        function mostrarOpcionesInventario(
            tipo
        ) {

            const mapa = {
                departamento:
                    'opciones-departamento-inventario',
                grupo:
                    'opciones-grupo-inventario',
                subgrupo:
                    'opciones-subgrupo-inventario',
                marca:
                    'opciones-marca-inventario'
            };

            const dropdown =
                document.getElementById(
                    mapa[tipo]
                );

            dropdown?.classList.remove(
                'hidden'
            );

        }


        /*
         * =========================================================
         * LIMPIAR INDIVIDUALMENTE
         * =========================================================
         */
        function limpiarDepartamentoInventario() {

            seleccionarFiltroInventario(
                'departamento',
                '',
                ''
            );

            limpiarGrupoInventario();

            actualizarMarcasInventario();

        }


        function limpiarGrupoInventario() {

            document.getElementById(
                'inventario-grupo'
            ).value = '';

            document.getElementById(
                'buscar-grupo-inventario'
            ).value = '';

            document.getElementById(
                'opciones-grupo-inventario'
            )?.classList.add('hidden');

            limpiarSubgrupoInventario();

        }


        function limpiarSubgrupoInventario() {

            document.getElementById(
                'inventario-subgrupo'
            ).value = '';

            document.getElementById(
                'buscar-subgrupo-inventario'
            ).value = '';

            document.getElementById(
                'opciones-subgrupo-inventario'
            )?.classList.add('hidden');

        }


        function limpiarMarcaInventario() {

            document.getElementById(
                'inventario-marca'
            ).value = '';

            document.getElementById(
                'buscar-marca-inventario'
            ).value = '';

            document.getElementById(
                'opciones-marca-inventario'
            )?.classList.add('hidden');

        }

        async function importarProductosInventario() {

            const proveedorId =
                document.getElementById(
                    'inventario-proveedor'
                )?.value;

            const params =
                new URLSearchParams({

                    departamento:
                        document.getElementById(
                            'inventario-departamento'
                        )?.value || '',

                    grupo:
                        document.getElementById(
                            'inventario-grupo'
                        )?.value || '',

                    subgrupo:
                        document.getElementById(
                            'inventario-subgrupo'
                        )?.value || '',

                    marca:
                        document.getElementById(
                            'inventario-marca'
                        )?.value || ''

                });

            // Solo enviamos proveedor_id cuando existe.
            if (proveedorId) {

                params.set(
                    'proveedor_id',
                    proveedorId
                );

            }


            try {

                const response =
                    await fetch(
                        `/api/productos/importar-analisis?${params.toString()}`
                    );

                if (!response.ok) {
                    throw new Error(
                        'No se pudieron obtener los productos.'
                    );
                }

                const productos =
                    await response.json();


                if (
                    !Array.isArray(productos) ||
                    productos.length === 0
                ) {

                    mostrarNotificacionInventario(
                        'No se encontraron productos con los filtros seleccionados.'
                    );

                    return;

                }


                const normalizarCodigoImportacion =
                    function (valor) {

                        let codigo =
                            String(
                                valor || ''
                            ).trim();

                        // Mantiene la misma regla de códigos
                        // utilizada por la búsqueda manual.
                        if (/^\d+$/.test(codigo)) {
                            codigo =
                                codigo.padStart(
                                    6,
                                    '0'
                                );
                        }

                        return codigo;
                    };


                const codigosExistentes =
                    new Set(
                        Array.from(
                            document.querySelectorAll(
                                '.inp-codigo'
                            )
                        )
                            .map(input =>
                                normalizarCodigoImportacion(
                                    input.value
                                )
                            )
                            .filter(Boolean)
                    );


                let importados = 0;


                for (
                    const producto
                    of productos
                ) {

                    const codigo =
                        normalizarCodigoImportacion(
                            producto.codigo_st ||
                            producto.codigo ||
                            ''
                        );

                    if (!codigo) {
                        continue;
                    }

                    if (
                        codigosExistentes.has(
                            codigo
                        )
                    ) {
                        continue;
                    }


                    const fila =
                        agregarFilaInventario(
                            codigo,
                            producto.descripcion || '',
                            0
                        );

                    if (fila) {

                        codigosExistentes.add(
                            codigo
                        );

                        importados++;

                    }

                }



                if (importados > 0) {

                    renderizarProductosMovil();

                }


                // Actualizar el total antes de cerrar el modal.
                recalcularTotalEmpaques();


                // Cerrar el importador.
                window.cerrarImportadorInventario();


                if (importados > 0) {

                    mostrarNotificacionInventario(
                        `${importados} producto(s) agregado(s) al inventario.`
                    );

                } else {

                    mostrarNotificacionInventario(
                        'Los productos seleccionados ya están en el inventario.'
                    );

                }


            } catch (error) {

                console.error(
                    'Error importando productos:',
                    error
                );

                mostrarNotificacionInventario(
                    error.message ||
                    'No se pudieron importar los productos.'
                );

            }

        }


        /* Mostrar modal para confirmar la reapertura del inventario. */
        function mostrarModalConfirmarReapertura() {
            return new Promise(resolve => {
                const modal = document.createElement('div');

                // Fondo oscuro y contenedor centrado.
                modal.className =
                    'fixed inset-0 z-[160] flex items-center justify-center ' +
                    'bg-slate-900/50 backdrop-blur-sm p-4';

                modal.innerHTML = `
            <div role="dialog"
                 aria-modal="true"
                 aria-labelledby="titulo-confirmar-reapertura"
                 class="w-full max-w-md rounded-2xl bg-white
                        p-6 shadow-2xl">

                <div class="mb-4 flex items-center gap-3">
                    <span class="flex h-11 w-11 items-center
                                 justify-center rounded-xl
                                 bg-indigo-50 text-indigo-700">
                        <i class="fa-solid fa-rotate-left text-xl"></i>
                    </span>

                    <h2 id="titulo-confirmar-reapertura"
                        class="text-lg font-bold text-slate-800">
                        Reabrir inventario
                    </h2>
                </div>

                <p class="text-sm leading-6 text-slate-600">
                    ¿Deseas reabrir este inventario como borrador?
                </p>

                <div class="mt-6 flex justify-end gap-3">
                    <button type="button"
                            data-accion="cancelar"
                            class="rounded-xl border border-slate-300
                                   px-4 py-2 text-sm font-semibold
                                   text-slate-700 hover:bg-slate-50">
                        Cancelar
                    </button>

                    <button type="button"
                            data-accion="confirmar"
                            class="rounded-xl bg-indigo-600 px-4 py-2
                                   text-sm font-semibold text-white
                                   hover:bg-indigo-700">
                        Aceptar
                    </button>
                </div>
            </div>
        `;

                // Cerrar el modal y devolver la decisión del usuario.
                function finalizar(confirmado) {
                    modal.remove();
                    resolve(confirmado);
                }

                modal.querySelector('[data-accion="cancelar"]')
                    .addEventListener('click', () => finalizar(false));

                modal.querySelector('[data-accion="confirmar"]')
                    .addEventListener('click', () => finalizar(true));

                // Cerrar al pulsar fuera de la ventana.
                modal.addEventListener('click', event => {
                    if (event.target === modal) {
                        finalizar(false);
                    }
                });

                // Permitir cancelar con la tecla Escape.
                function manejarTeclado(event) {
                    if (event.key === 'Escape') {
                        finalizar(false);
                    }
                }

                modal.addEventListener('keydown', manejarTeclado);
                document.body.appendChild(modal);

                // Enfocar la opción menos destructiva.
                modal.querySelector('[data-accion="cancelar"]').focus();
            });
        }



        /* Conectar las opciones de reapertura de escritorio y móvil. */
        document.querySelectorAll('.btn-reabrir-inventario')
            .forEach(boton => {
                boton.addEventListener('click', async () => {
                    // Evitar envíos repetidos.
                    if (boton.disabled) {
                        return;
                    }

                    // Mostrar el modal y esperar la decisión del usuario.
                    const confirmado = await mostrarModalConfirmarReapertura();

                    // Si cancela, no se envía la petición al servidor.
                    if (!confirmado) {
                        return;
                    }

                    boton.disabled = true;

                    try {
                        const response = await fetch(
                            `/api/inventario/${inventarioId}/reabrir`,
                            {
                                method: 'POST',
                                headers: {
                                    'Accept': 'application/json'
                                }
                            }
                        );

                        const data = await response.json().catch(
                            () => ({})
                        );

                        if (!response.ok || !data.ok) {
                            throw new Error(
                                data.error ||
                                'No se pudo reabrir el inventario.'
                            );
                        }

                        // Recargar para activar los controles de borrador.
                        window.location.reload();

                    } catch (error) {
                        console.error(
                            'Error al reabrir inventario:',
                            error
                        );

                        if (typeof mostrarNotificacionInventario === 'function') {
                            mostrarNotificacionInventario(
                                error.message ||
                                'No se pudo reabrir el inventario.',
                                'error'
                            );
                        } else {
                            window.alert(error.message);
                        }

                        boton.disabled = false;
                    }
                });
            });



        window.agregarFilaInventario =
            agregarFilaInventario;

        window.validarCantidadInventario =
            validarCantidadInventario;

        window.recalcularTotalEmpaques =
            recalcularTotalEmpaques;

        // API pública para reutilizar la tabla desde el importador Excel.
        window.obtenerUbicacionInventarioActiva =
            () => ubicacionInventarioActiva;
        window.renderizarProductosMovil =
            renderizarProductosMovil;
        window.mostrarNotificacionInventario =
            mostrarNotificacionInventario;
    