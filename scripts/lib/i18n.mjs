import { ESTADOS_PROPIEDAD } from '../../admin/js/estados.js';
// Textos fijos del sitio en español e inglés, y rutas de cada idioma.

// Rutas de cada idioma: admin/js/rutas.js (las comparte el panel, que no deja usar sus carpetas a una página).
export { RUTAS } from '../../admin/js/rutas.js';

const ES = {
	htmlLang: 'es', ogLocale: 'es_GT', dateLocale: 'es-GT',
	// Renta vacacional (cuadro de reserva de la ficha)
	vacTitulo: 'Reserva tu estancia', vacPorNoche: 'por noche', vacImpuestos: '+ impuestos (IVA 12 % e INGUAT 10 %)', vacImpuestosCorto: '+ IVA 12 % e INGUAT 10 %', vacFinde: 'Viernes y sábado: {precio}',
	vacCalendario: 'Calendario de disponibilidad', vacMesAnterior: 'Mes anterior', vacMesSiguiente: 'Mes siguiente',
	vlBuscar: 'Buscar casas disponibles', vlComo: 'Cómo reservar', vlPaso1: 'Elige fechas y huéspedes', vlPaso2: 'Ves el total y envías la solicitud', vlPaso3: 'Te confirmamos con un código de reserva', vlTotal1: '{total} · 1 noche, con impuestos', vlTotalN: '{total} · {n} noches, con impuestos', vlSinCasas: 'No hay casas libres para esas fechas y huéspedes.',
	vacLlegada: 'Llegada', vacSalida: 'Salida', vacCheckIn: 'desde las {hora}', vacCheckOut: 'hasta las {hora}', vacSinFecha: 'Elige una fecha',
	vacHuespedes: 'Huéspedes', vacHuesped1: '1 huésped', vacHuespedesN: '{n} huéspedes', vacMinimo: 'Estancia mínima: {n} noches.', vacMinimoGlobo: 'Mínimo {n} noches',
	vacOcupado: 'ocupado', vacOcupadoCelda: 'Ocupado', vacSoloSalida: 'solo salida', vacSoloSalidaCelda: 'Solo salida', vacSoloSalidaGlobo: 'Puedes salir este día hasta las {hora}: esa noche ya está reservada.', vacDiaOcupado: 'Ese día ya está ocupado: elige otro.', vacYaPediste: 'Ya enviaste una solicitud para esta casa.', vacFechasYaNo: 'Las fechas que elegiste ya no están libres en esta casa: elige otras.', vacPrecioCambio: 'El precio cambió: revisa el total y vuelve a enviar.', vacEntreOcupadas: 'Entre tu llegada y ese día hay noches ocupadas: elige una salida antes o toca otro día de llegada.', vacNuevaLlegada: 'Entre tu llegada y ese día hay noches ocupadas: tu llegada ahora es el {fecha}.', vacLlegadaElegida: 'llegada', vacSalidaElegida: 'salida', vacNoDisponible: 'no disponible',
	vacEligeLlegada: 'Toca el día de llegada en el calendario.', vacEligeSalida: 'Ahora toca el día de salida.', vacSalidaDesde: 'La primera salida posible es el {fecha}.', vacCambiarLlegada: 'Para cambiar la llegada, toca un día anterior o tócala otra vez para quitarla.', vacVerMes: 'Ver {mes}', vacSinSalida: 'Desde ese día no hay noches libres suficientes: toca otro día de llegada.', vacEnMinimo: 'dentro de la estancia mínima',
	vacNoche1: '1 noche', vacNochesN: '{n} noches', vacLimpieza: 'Limpieza', vacIva: 'IVA (12 %)', vacInguat: 'INGUAT (10 %)', vacTotal: 'Total',
	vacDeposito: 'Depósito reembolsable', vacDepositoNota: 'Se paga aparte y se devuelve al salir; no lleva impuestos.',
	vacVerNoches: 'Ver el precio de cada noche', vacBorrar: 'Borrar fechas', vacPausada: 'Esta casa no está disponible por ahora.', vacSolicitar: 'Solicitar reserva', vacEligeFechas: 'Primero elige tus fechas', vacBotonLlegada: 'Elige tu fecha de llegada', vacBotonSalida: 'Ahora elige tu salida', vacBotonPersonas: '¿Cuántas personas vienen?', vacCuantas: '¿Cuántas personas?', vacPasos: 'Pasos para reservar', vacPasoFechas: 'Fechas', vacPasoPersonas: 'Personas', vacPasoDatos: 'Tus datos', vacReservar: 'Reservar',
	vacSinCobro: 'Tus fechas quedan apartadas hasta que el anfitrión responda (a más tardar en 24 horas). Todavía no se cobra nada: si se confirma, le pagas directo al propietario.',
	vacErrFechas: 'Elige la llegada y la salida en el calendario.', vacErrOcupada: 'Hay noches ocupadas entre esas fechas. Elige otras.',
	vacErrMinimo: 'La estancia mínima es de {n} noches.', vacErrMaximo: 'La estancia máxima es de {n} noches.', vacErrPasado: 'La llegada no puede ser antes de hoy.',
	vacCodigo: '¡Solicitud enviada! Tu código de reserva es {codigo}. Tus fechas quedan apartadas hasta que el anfitrión responda, a más tardar en 24 horas.',
	
	vacResumen: 'Solicitud de reserva: llegada {llegada}, salida {salida} ({noches}), {huespedes}. Total aprox. {total} con impuestos.',
	fNochesMin: 'Estancia mínima', fCamas: 'Camas', fMascotas: 'Mascotas', fLimpieza: 'Limpieza (por estancia)',
	vacAntes: 'Antes de reservar', vacMascotasSi: 'Se aceptan', vacMascotasNo: 'No se aceptan', vacComoLlegar: 'Cómo llegar',
	// Chat de la reserva (/reserva/)
	vacChatTitulo: 'Tu reserva', vacChatCargando: 'Cargando tu reserva…', vacChatVer: 'Ver mi reserva y chatear', vacCorreo: 'Correo (te avisamos ahí cuando te respondan)',
	vacChatSin: 'No encontramos esta reserva. Abre el enlace que recibiste al reservar.',
	vacChatSinRed: 'No pudimos cargar tu reserva: revisa tu conexión.', vacChatReintentar: 'Reintentar',
	vacChatVacio: 'Escribe tu duda: te responde el anfitrión o nuestro equipo.', vacChatPh: 'Escribe un mensaje…', vacChatEnviar: 'Enviar',
	vacChatBloqueo: 'Por seguridad, aquí no se comparten teléfonos, correos ni enlaces. Todo se coordina aquí, en tu reserva.',
	// Qué parte parece contacto (V.tipoDeContacto), en una línea. «…Pago»: con la cámara a la mano (reserva confirmada y
	// sin comprobante); sin ella no se promete la foto. La dirección sí llega al marcarse el pago (reservas.mjs «pago»).
	vacChatBloqueoTelefono: 'Parece un número de teléfono. Por aquí no se comparten contactos.',
	vacChatBloqueoTelefonoPago: 'Parece un número de teléfono: si es una referencia de pago, súbela como foto del comprobante (📷).',
	vacChatBloqueoCorreo: 'Parece un correo. Por aquí no se comparten contactos.',
	vacChatBloqueoRed: 'Parece un usuario de red social. Por aquí no se comparten contactos.',
	vacChatBloqueoEnlace: 'Parece un enlace. Por aquí no se comparten enlaces.',
	vacChatBloqueoEnlacePago: 'Parece un enlace: si es tu comprobante, súbelo como foto (📷).',
	vacChatBloqueoUbicacion: 'Parecen coordenadas: la dirección te llega al confirmarse el pago.',
	vacChatBloqueoUbicacionPagada: 'Parecen coordenadas: la dirección ya está arriba, en este chat.',
	vacChatBloqueoUbicacionSin: 'Parecen coordenadas. Por aquí no se comparten ubicaciones.',
	vacChatBloqueoRaro: '«{parte}» lleva letras o cifras de otro teclado y parece un contacto. Escríbelo con letras normales.',
	vacChatFallo: 'No se pudo enviar. Inténtalo de nuevo.', vacChatTu: 'Tú', vacChatSocio: 'Anfitrión', vacChatEquipo: 'Equipo Inmobiliario',
	vacChatEstadoPendiente: 'Esperando confirmación', vacChatEstadoConfirmada: 'Reserva confirmada', vacChatEstadoNo: 'No se concretó', vacChatEstadoCancelada: 'Reserva cancelada',
	vacChatVerCasa: 'Ver la casa', vacChatPago: 'Datos del propietario para pagar tu reserva', vacChatEstadoPagada: 'Pago recibido',
	vacChatSiguePendiente: 'Tus fechas están apartadas hasta que el anfitrión responda, a más tardar en 24 horas. Te avisamos por correo.',
	vacChatSigueTarde: 'El anfitrión todavía no responde; ya avisamos a nuestro equipo.',
	vacChatSigueEquipo: 'Tu solicitud la está revisando el equipo: te respondemos aquí, a más tardar en 24 horas. Te avisamos por correo.',
	vacChatSigueVencida: 'Esta solicitud venció sin respuesta. Puedes elegir otras fechas en la ficha de la casa.',
	vacChatSigueConfirmada: 'Págale directo al propietario con los datos de abajo (Equipo Inmobiliario no recibe pagos) y adjunta la foto de tu comprobante con el botón de la cámara. Paga antes del {fecha}: si no, la reserva se cancela sola.',
	vacChatSigueSinPlazo: 'Págale directo al propietario con los datos de abajo (Equipo Inmobiliario no recibe pagos) y adjunta la foto de tu comprobante con el botón de la cámara. Paga antes de llegar.',
	vacChatSigueReabierto: 'El anfitrión todavía no ve tu pago: revisa tu transferencia y adjunta otra vez el comprobante con el botón de la cámara antes del {fecha}. Nuestro equipo revisa la reserva contigo.',
	vacChatSigueComprobante: 'Comprobante enviado: el anfitrión lo revisa. Cuando confirme tu pago, aquí verás la dirección y cómo llegar.',
	vacChatSiguePagada: '¡Todo listo! Abajo están la dirección, el mapa y cómo llegar.',
	vacChatSigueNo: 'Puedes elegir otras fechas en la ficha de la casa.', vacChatOtrasFechas: 'Elegir otras fechas', vacChatSigueCancelada: 'Si tienes dudas, escríbenos aquí.',
	vacChatLlegada: 'Datos de llegada', vacChatMapa: 'Abrir el mapa', vacChatHorario: 'Entrada desde las {entrada} · Salida hasta las {salida}', vacChatVisto: 'Visto',
	vacChatFoto: 'Adjuntar foto del comprobante', vacChatFotoGrande: 'No pudimos abrir esa foto: mándala como JPG o PNG.', vacChatFotoTope: 'Ya subiste el máximo de fotos de esta reserva.', vacChatTope: 'Este chat llegó a su máximo de mensajes.', vacChatComprobante: 'Comprobante de pago',
	vacChatNota: 'Guarda este enlace: con él vuelves a tu reserva. La dirección aparece aquí cuando se recibe tu pago.',
	vacChatGuarda: 'Guarda este enlace: con él vuelves a tu reserva.', vacChatApartadas: 'Tus fechas están apartadas: el anfitrión responde en 24 h.', vacChatSoloComprobante: 'Solo se aceptan fotos del comprobante de pago', vacChatTuReserva: 'Tu reserva {codigo}', vacChatEsperando: 'Esperando respuesta',
	vacChatPasoPedida: 'Pedida', vacChatPasoConfirmada: 'Confirmada', vacChatPasoPaga: 'Paga', vacChatPasoLlegada: 'Llegada',
	vacChatVence: 'Vence {cuando}', vacChatPagaYSube: 'Paga y sube tu comprobante', vacChatPagaAntes: 'Paga antes de llegar', vacChatSubir: 'Subir comprobante',
	vacChatOtraVez: 'Vuelve a subir tu comprobante', vacChatEnviado: 'Comprobante enviado', vacChatLoRevisa: 'El anfitrión lo revisa',
	vacChatLlegas: 'Llegas el {dia}', vacChatDireccionAbajo: 'La dirección y cómo llegar están abajo', vacChatPagaDirecto: 'Paga directo al propietario',
	vacChatCopiar: 'Copiar datos', vacChatCopiado: 'Datos copiados', vacChatTotal: 'Total', vacChatEvPidio: 'Pediste reservar', vacChatEvConfirmo: 'El anfitrión confirmó tu reserva',
	vacChatEvConfirmoEquipo: 'Confirmamos tu reserva', vacChatEvPagado: 'Se recibió tu pago', vacChatEnviando: 'Enviando…', vacChatNoSeEnvio: 'No se envió · Reintentar',
	vacChatIrCita: 'Ir al mensaje citado', vacChatDatosPago: 'Datos de pago', vacChatCuadra: 'Cuadra', vacChatTraduccionAuto: 'Traducción automática',
	vacReglas: 'Reglas de la casa', vacReglasGenerales: '', vacCancelacion: 'Cancelación', vacCancelacionGeneral: '',
	inicio: 'Inicio', propiedades: 'Propiedades', comprar: 'Comprar', rentar: 'Rentar', propiedadesVip: 'Propiedades VIP', verTodas: 'Ver todas', porZona: 'Buscar por zona', porZonaTipo: 'Buscar por zona y tipo',
	// Bloque de precios de una zona (listingPage → bloquePrecios)
	preciosTitulo: 'Precios en {zona}', preciosRango: 'Rango', preciosMediana: 'Precio mediano', preciosPorM2: 'Precio mediano por\u00a0m²', preciosPorFt2: 'Precio mediano por\u00a0sq\u00a0ft', preciosBase: 'Con {n} precios publicados en {moneda}.',
	abrirMenu: 'Abrir menú', enlaces: 'Enlaces', zonas: 'Zonas',
	vendeBoton: 'Vende tu propiedad', vendeQue: '¿Qué quieres vender o rentar?', vendeQuePh: 'Casa en zona 15, 3 habitaciones…', cerrarAviso: 'Cerrar aviso de idioma',
	plantilla: 'Diseño basado en una plantilla de', escribenos: 'Escríbenos por WhatsApp',
	buscarPropiedades: 'Buscar propiedades', buscar: 'Buscar', anterior: 'Anterior', siguiente: 'Siguiente', navCarrusel: 'Navegación del carrusel',
	deEstrellas: 'de 5 estrellas', escribir: 'Escribir',
	resenasGoogle: 'Reseñas en Google', verEnGoogle: 'Ver todas en Google', dejarResena: 'Dejar una reseña', resenasTotal: 'reseñas',
	basadoEn: 'Basado en', leerMas: 'Leer más', leerMenos: 'Leer menos', verResena: 'Ver reseña', publicadaEn: 'Publicada en', anonimo: 'Usuario de Google',
	enVenta: 'En venta', enRenta: 'En renta', enVacacional: 'Renta vacacional', verDetalles: 'Ver detalles', precioRebajado: 'Precio rebajado', antes: 'Antes', precioConsultar: 'Precio a consultar', mes: '/mes',
	habitacion: 'habitación', habitaciones: 'habitaciones', bano: 'baño', banos: 'baños',
	// Formulario
	nombre: 'Nombre', telefono: 'Teléfono / WhatsApp', codigoPais: 'Código de país', telefonoPh: '', correo: 'Correo electrónico', mensaje: 'Mensaje',
	fechaVisita: 'Fecha (opcional)', tipoVisita: 'Tipo de visita', presencial: 'Presencial', videollamada: 'Videollamada',
	enviar: 'Enviar', trampa: 'Deja vacío', msgInteres: 'Hola, me interesa la propiedad "{titulo}". ¿Me pueden dar más información?',
	// Asesor
	asesorInmobiliario: 'Asesor inmobiliario', correoBtn: 'Correo', msgAsesor: 'Hola {nombre}, me interesa la propiedad "{titulo}".',
	// Listado
	busquedaAvanzada: 'Búsqueda avanzada', lugar: 'Lugar', lugarPh: 'Zona o municipio', departamento: 'Departamento', todosDepartamentos: 'Todos los departamentos',
	municipio: 'Municipio', municipioDe: 'Municipio · {dep}', sinResultadosGrupo: 'Sin resultados', precio: 'Precio', moneda: 'Moneda', minimo: 'Mínimo', maximo: 'Máximo',
	masFiltros: 'Más filtros', residencial: 'Residencial o colonia',
	iaFrase: 'Describe lo que buscas', iaFrasePh: 'Casa en zona 15 con 3 habitaciones hasta US$ 400,000', iaBuscar: 'Buscar con la frase',
	iaNota: 'La IA solo elige filtros; las casas que ves son las publicadas.', iaError: 'No pude entender la frase: usa los filtros', areaM2: 'Área m²', fCondicion: 'Condición', entregaMes: 'entrega {mes}', verTodasN: 'Ver todas ({n})',
	quitar: 'Quitar', desde: 'Desde', hasta: 'Hasta', filtrosPuestos: 'Búsqueda avanzada ({n} filtros puestos)', vacacionalCorto: 'Vacacional',
	operacion: 'Operación', todas: 'Todas', todos: 'Todos', venta: 'Venta', renta: 'Renta', vacacional: 'Renta vacacional',
	tipo: 'Tipo', zona: 'Zona', ordenar: 'Ordenar', recientes: 'Más recientes', precioAsc: 'Precio: menor a mayor', precioDesc: 'Precio: mayor a menor',
	precioMax: 'Precio máximo', limpiar: 'Limpiar', propiedad: 'propiedad', propiedadesN: 'propiedades',
	sinResultados: 'No encontramos propiedades con esos filtros.', listadoVacio: 'Por ahora no hay propiedades aquí.', verTodasPropiedades: 'Ve todas las propiedades', cuentanos: 'Cuéntanos qué buscas', teAyudamos: 'y te ayudamos.',
	paginacion: 'Paginación', noEncuentras: '¿No encuentras lo que buscas? Te ayudamos',
	// Ficha
	calcTitulo: 'Calcula tu cuota mensual', enganche: 'Enganche %', tasa: 'Tasa anual %', anios: 'Años',
	calcNota: 'Cálculo referencial; la cuota final depende del banco. Te ayudamos con el financiamiento.',
	// Calculadora de renta
	rentaTitulo: '¿Cuánto te puede rentar?', rentaIntro: 'Estima cuánto te quedaría al mes si la compras para alquilarla.',
	rentaPrecio: 'Precio de compra', rentaMensual: 'Renta mensual', rentaMoneda: 'Moneda', rentaUso: 'Uso', rentaRegimen: 'Tu régimen fiscal', rentaRegPequeno: 'Pequeño contribuyente (5 %)', rentaRegGeneral: 'General (IVA 12 % + ISR 5 %)', rentaRegNinguno: 'Sin impuestos', rentaLimitePeq: 'Con esta renta pasas el límite de pequeño contribuyente ({limite} al año): te toca el régimen general.',
	rentaHabitacional: 'Habitacional', rentaMixto: 'Mixto', rentaComercial: 'Comercial',
	rentaSugerida: 'Renta sugerida con un rendimiento típico del mercado. Cámbiala si ya sabes cuánto cobrarías.',
	rentaSupuestos: 'Ajustar supuestos', rentaVacancia: 'Vacancia (% del año sin inquilino)', rentaGastos: 'Gastos de operación (% de lo cobrado)',
	rentaPlazoContrato: 'Plazo del contrato de arrendamiento', rentaPlazoAnio: '1 año', rentaPlazoAnios: '{n} años',
	rentaNetoMensual: 'Ingreso neto mensual estimado', rentaRendNeto: 'Rendimiento anual neto', rentaRendBruto: 'Rendimiento bruto',
	rentaEscenarios: 'Si la renta cambia', rentaEscRenta: 'Renta', rentaEscNeto: 'Neto al mes', rentaEscRend: 'Rendimiento',
	rentaMenos10: '−10 %', rentaActual: 'Actual', rentaMas10: '+10 %',
	rentaVacio: 'Escribe el precio y la renta mensual para ver el cálculo.',
	rentaDesgloseTitulo: 'Así se calcula (primer año)', rentaDBruta: 'Renta del año', rentaDEfectivo: 'Ingreso efectivo', rentaDVacancia: 'Vacancia', rentaDGastos: 'Gastos de operación',
	rentaDIusi: 'IUSI', rentaDComision: 'Comisión de arrendamiento (prorrateada)', rentaDExento: 'Exento', rentaDIsr: 'ISR (5 %; 7 % sobre Q 30,000 al mes)', rentaDIvaPeq: 'IVA pequeño contribuyente 5 %', rentaDIvaGen: 'IVA 12 % lo cobras aparte al inquilino', rentaDNeto: 'Te queda al año', rentaDNetoMes: 'Al mes',
	rentaIva: 'IVA 12 %: lo paga el inquilino encima de la renta (unos {monto} al mes). No es un costo tuyo.',
	rentaNota: 'Los impuestos salen del régimen que elijas; tu contador te dice cuál es el tuyo. Incluye la comisión de arrendamiento (rentas según el plazo del contrato, más IVA), que se paga al firmar y aquí se reparte en los años del contrato.',
	rentaAviso: 'Estimación de referencia, no es asesoría financiera ni fiscal.',
	rentaCta: 'Pide un análisis completo con un asesor',
	rentaListo: 'Listo: pusimos el cálculo en tu mensaje. Completa tus datos y envíalo.',
	rentaResumen: 'Hola, quiero un análisis completo de inversión para alquilar.\nPrecio: {precio}\nRenta: {renta} al mes\nUso: {uso}\nIngreso neto estimado: {neto} al mes\nRendimiento neto: {rend} al año (bruto {bruto})\nSupuestos: vacancia {vacancia} %, gastos {gastos} %\nPrimer año: renta {bruta} − vacancia {vacMonto} = ingreso efectivo {efectivo} − gastos {gastosMonto} − IUSI {iusi}{comisionResta} − ISR {isr}{ivaResta} = te queda {netoAnual}{ivaNota}',
	rentaPagTitulo: 'Calculadora de renta', rentaPagMeta: 'Calculadora de renta: cuánto deja un inmueble en alquiler',
	rentaPagDesc: 'Calcula el ingreso neto mensual y el rendimiento de una propiedad en alquiler en Guatemala, con vacancia, gastos, IUSI e ISR.',
	rentaPagLead: 'Escribe el precio de la propiedad y la renta que esperas cobrar. Te mostramos cuánto te queda al mes después de vacancia, gastos e impuestos.',
	rentaPagForm: 'Pide tu análisis completo', rentaPagFormTexto: 'Un asesor revisa contigo los números, el régimen fiscal y propiedades que encajan con tu meta.',
	rentaLink: 'Calculadora de renta',
	fTipo: 'Tipo', fOperacion: 'Operación', fEstado: 'Estado', fHabitaciones: 'Habitaciones', fBanos: 'Baños', fParqueos: 'Parqueos',
	fConstruccion: 'Construcción', fTerreno: 'Terreno', fNiveles: 'Niveles', fAnio: 'Año de construcción', fMantenimiento: 'Mantenimiento', fUbicacion: 'Ubicación', fPrecioM2: 'Precio por m²', fCodigo: 'Código',
	compartir: 'Compartir', compartirWa: 'Compartir por WhatsApp', compartirFb: 'Compartir en Facebook', copiarEnlace: 'Copiar enlace',
	verFotosN: 'Ver las {n} fotos', caracteristicas: 'Características', anteriorFoto: 'Foto anterior', siguienteFoto: 'Foto siguiente',
	descripcion: 'Descripción', amenidades: 'Amenidades', video: 'Video', ubicacion: 'Ubicación', videoDe: 'Video de', mapaDe: 'Mapa de',
	agendaVisita: 'Agenda una visita', agendarVisita: 'Agendar visita', llamar: 'Llamar', quieroInfo: 'Quiero más información', similares: 'Propiedades similares',
	msgWaFicha: 'Hola, me interesa la propiedad "{titulo}" ({url}).',
	// Propiedad vendida, rentada o que ya no está disponible
	avisoVendida: 'Esta propiedad ya se vendió', avisoRentada: 'Esta propiedad ya se rentó',
	avisoCerradaTexto: 'Ya no está en el mercado, pero tenemos opciones parecidas. Cuéntanos qué buscas y te las enviamos.',
	verSimilares: 'Ver propiedades similares', buscasParecida: '¿Buscas algo parecido?',
	noDisponibleTitulo: 'Esta propiedad ya no está disponible',
	noDisponibleTexto: 'Por ahora no está a la venta ni en renta. Mira otras opciones o escríbenos y te ayudamos a encontrar algo parecido.',
	msgWaCerrada: 'Hola, vi la propiedad "{titulo}" ({url}), que ya no está disponible. ¿Tienen algo parecido?',
	// VIP
	vipIntro: 'Una selección exclusiva de residencias y proyectos con atención personalizada de principio a fin.',
	vipPronto: 'Muy pronto publicaremos nuevas propiedades exclusivas.', contactanos: 'Contáctanos', paraConocerlas: 'para conocerlas antes.',
	vipTitulo: 'Propiedades VIP y exclusivas', vipDesc: 'Residencias exclusivas en Guatemala con atención personalizada. Conoce nuestra selección de propiedades VIP.',
	masVip: 'Más propiedades VIP', propiedadExclusiva: 'Propiedad exclusiva', hablarAsesor: 'Hablar con un asesor', agendarPrivada: 'Agendar visita privada',
	laPropiedad: 'La propiedad', unica: 'Lo que la hace única', galeria: 'Galería', verFoto: 'Ver foto',
	galeriaFotos: 'Galería de fotos', cerrar: 'Cerrar',
	// «Preguntas» (el «?» del sitio y su panel; js/site.js)
	pqTitulo: 'Preguntas', pqNota: 'Respuestas escritas por nuestro equipo.', pqEscribe: 'Escribe tu pregunta', pqPreguntar: 'Preguntar', pqVolver: 'Volver', pqTodas: 'Ver todas las preguntas', pqSirvio: '¿Te sirvió?', pqSi: 'Sí', pqNo: 'No', pqNada: 'No tenemos esa respuesta todavía.',
	vipContactoTexto: 'Déjanos tus datos y un asesor te contactará para coordinar una visita, presencial o por videollamada.',
	msgWaVip: 'Hola, me interesa la propiedad exclusiva "{titulo}" ({url}).',
	// Blog y páginas
	blog: 'Blog', blogPronto: 'Pronto publicaremos artículos sobre el mercado inmobiliario en Guatemala.',
	blogTitulo: 'Blog inmobiliario', blogDesc: 'Consejos para comprar, vender y rentar propiedades en Guatemala: financiamiento, zonas, trámites y tendencias del mercado.',
	blogLead: '¿Buscas una propiedad? Te asesoramos sin costo', masArticulos: 'Más artículos',
	noEncontrada: 'Página no encontrada', noExiste: 'La página que buscas no existe o la propiedad ya no está disponible.', verPropiedades: 'Ver propiedades',
	duenosTitulo: 'Propietarios y colaboradores', duenosLead: 'Tu portal ahora es tu panel',
	duenosTexto: 'Lo que veías aquí (cómo va tu propiedad, consultas, visitas y ofertas) ahora está en tu panel, junto con todas tus propiedades. Entras con tu correo y tu contraseña.',
	duenosEntrar: 'Entrar a mi panel', duenosPrimeraVez: '¿Primera vez? Pídele el acceso a tu asesor: te llega un correo para poner tu contraseña.',
	duenosPedir: 'Pedir mi acceso', duenosMsgWa: 'Hola, quiero el acceso a mi panel de propietario.',
	otroIdioma: 'EN', otroIdiomaLabel: 'View this page in English',
	// Mensajes que muestra el navegador (formularios, búsqueda, calculadora)
	jsErrorDatos: 'Escribe tu nombre y un teléfono válido.', jsErrorCorreo: 'Revisa tu correo (p. ej. nombre@correo.com).',
	jsGracias: '¡Gracias! Recibimos tus datos y un asesor te contactará pronto.',
	jsFallo: 'No pudimos enviar el formulario.', jsSinChat: 'Recibimos tu solicitud, pero no pudimos abrir su chat: te contactaremos.', jsSoy: 'Hola, soy ', jsVisita: ' Me gustaría visitarla el ', jsTel: ' Mi teléfono: ',
	cerrarFiltros: 'Cerrar filtros', jsVer: 'Ver',
	jsUna: '1 propiedad', jsVarias: ' propiedades',
	jsCuota: 'Cuota aproximada: ', jsAlMes: ' al mes', jsEnganche: 'Enganche ', jsPrestamo: ' · Préstamo '
};

const EN = {
	htmlLang: 'en', ogLocale: 'en_US', dateLocale: 'en-US',
	vacTitulo: 'Book your stay', vacPorNoche: 'per night', vacImpuestos: '+ taxes (12% VAT and 10% INGUAT tourism tax)', vacImpuestosCorto: '+ 12% VAT and 10% tourism tax', vacFinde: 'Fri & Sat: {precio}',
	vacCalendario: 'Availability calendar', vacMesAnterior: 'Previous month', vacMesSiguiente: 'Next month',
	vlBuscar: 'Search available homes', vlComo: 'How to book', vlPaso1: 'Pick dates and guests', vlPaso2: 'See the total and send your request', vlPaso3: 'We confirm with a booking code', vlTotal1: '{total} · 1 night, taxes included', vlTotalN: '{total} · {n} nights, taxes included', vlSinCasas: 'No homes are free for those dates and guests.',
	vacLlegada: 'Check-in', vacSalida: 'Check-out', vacCheckIn: 'from {hora}', vacCheckOut: 'by {hora}', vacSinFecha: 'Pick a date',
	vacHuespedes: 'Guests', vacHuesped1: '1 guest', vacHuespedesN: '{n} guests', vacMinimo: 'Minimum stay: {n} nights.', vacMinimoGlobo: 'Min. {n} nights',
	vacOcupado: 'booked', vacOcupadoCelda: 'Booked', vacSoloSalida: 'check-out only', vacSoloSalidaCelda: 'Check-out', vacSoloSalidaGlobo: 'You can check out this day by {hora}: that night is already booked.', vacDiaOcupado: 'That day is already booked: pick another one.', vacYaPediste: 'You already sent a request for this place.', vacFechasYaNo: 'The dates you picked are no longer free at this place: please pick others.', vacPrecioCambio: 'The price changed: check the total and send again.', vacEntreOcupadas: 'There are booked nights between your check-in and that day: pick an earlier check-out or another check-in day.', vacNuevaLlegada: 'There are booked nights in between: your check-in is now {fecha}.', vacLlegadaElegida: 'check-in', vacSalidaElegida: 'check-out', vacNoDisponible: 'unavailable',
	vacEligeLlegada: 'Tap your check-in day on the calendar.', vacEligeSalida: 'Now tap your check-out day.', vacSalidaDesde: 'The earliest check-out is {fecha}.', vacCambiarLlegada: 'To change check-in, tap an earlier day or tap it again to clear it.', vacVerMes: 'Go to {mes}', vacSinSalida: 'There are not enough free nights from that day: tap another check-in day.', vacEnMinimo: 'within the minimum stay',
	vacNoche1: '1 night', vacNochesN: '{n} nights', vacLimpieza: 'Cleaning fee', vacIva: 'VAT (12%)', vacInguat: 'INGUAT (10%)', vacTotal: 'Total',
	vacDeposito: 'Refundable deposit', vacDepositoNota: 'Paid separately and returned after check-out; no taxes apply.',
	vacVerNoches: 'See the price of each night', vacBorrar: 'Clear dates', vacPausada: 'This home is not available right now.', vacSolicitar: 'Request booking', vacEligeFechas: 'First choose your dates', vacBotonLlegada: 'Choose your check-in date', vacBotonSalida: 'Now choose your check-out', vacBotonPersonas: 'How many guests are coming?', vacCuantas: 'How many guests?', vacPasos: 'Steps to book', vacPasoFechas: 'Dates', vacPasoPersonas: 'Guests', vacPasoDatos: 'Your details', vacReservar: 'Book',
	vacSinCobro: 'Your dates are held until the host replies (within 24 hours at most). You won\'t be charged yet: if confirmed, you pay the owner directly.',
	vacErrFechas: 'Pick your check-in and check-out dates on the calendar.', vacErrOcupada: 'Some nights in those dates are booked. Please pick others.',
	vacErrMinimo: 'The minimum stay is {n} nights.', vacErrMaximo: 'The maximum stay is {n} nights.', vacErrPasado: 'Check-in can\'t be before today.',
	vacCodigo: 'Request sent! Your booking code is {codigo}. Your dates are held until the host replies, within 24 hours at most.',
	
	vacResumen: 'Booking request: check-in {llegada}, check-out {salida} ({noches}), {huespedes}. Approx. total {total} incl. taxes.',
	fNochesMin: 'Minimum stay', fCamas: 'Beds', fMascotas: 'Pets', fLimpieza: 'Cleaning fee (per stay)',
	vacAntes: 'Before you book', vacMascotasSi: 'Allowed', vacMascotasNo: 'Not allowed', vacComoLlegar: 'Getting there',
	vacChatTitulo: 'Your booking', vacChatCargando: 'Loading your booking…', vacChatVer: 'See my booking and chat', vacCorreo: 'Email (we notify you there when we reply)',
	vacChatSin: 'We could not find this booking. Open the link you received when you booked.',
	vacChatSinRed: 'We could not load your booking: check your connection.', vacChatReintentar: 'Try again',
	vacChatVacio: 'Ask anything: the host or our team will reply.', vacChatPh: 'Write a message…', vacChatEnviar: 'Send',
	vacChatBloqueo: 'For your safety, phone numbers, emails and links are not shared here. Everything is arranged here, in your booking.',
	vacChatBloqueoTelefono: 'This looks like a phone number. Contact details are not shared here.',
	vacChatBloqueoTelefonoPago: 'This looks like a phone number: if it is a payment reference, upload it as a photo of the receipt (📷).',
	vacChatBloqueoCorreo: 'This looks like an email. Contact details are not shared here.',
	vacChatBloqueoRed: 'This looks like a social media username. Contact details are not shared here.',
	vacChatBloqueoEnlace: 'This looks like a link. Links are not shared here.',
	vacChatBloqueoEnlacePago: 'This looks like a link: if it is your receipt, upload it as a photo (📷).',
	vacChatBloqueoUbicacion: 'This looks like coordinates: the address reaches you once your payment is confirmed.',
	vacChatBloqueoUbicacionPagada: 'This looks like coordinates: the address is already above, in this chat.',
	vacChatBloqueoUbicacionSin: 'This looks like coordinates. Locations are not shared here.',
	vacChatBloqueoRaro: '“{parte}” uses characters from another keyboard and looks like contact details. Please type it with regular characters.',
	vacChatFallo: 'Could not send. Please try again.', vacChatTu: 'You', vacChatSocio: 'Host', vacChatEquipo: 'Equipo Inmobiliario',
	vacChatEstadoPendiente: 'Waiting for confirmation', vacChatEstadoConfirmada: 'Booking confirmed', vacChatEstadoNo: 'Not confirmed', vacChatEstadoCancelada: 'Booking cancelled',
	vacChatVerCasa: 'See the place', vacChatPago: 'Owner\'s payment details for your booking', vacChatEstadoPagada: 'Payment received',
	vacChatSiguePendiente: 'Your dates are held until the host replies, within 24 hours at most. We will email you.',
	vacChatSigueTarde: 'The host has not replied yet; our team has been notified.',
	vacChatSigueEquipo: 'Our team is reviewing your request: we will reply here within 24 hours at most. We will email you.',
	vacChatSigueVencida: 'This request expired without a reply. You can pick other dates on the listing.',
	vacChatSigueConfirmada: 'Pay the owner directly with the details below (Equipo Inmobiliario does not receive payments) and attach a photo of your receipt with the camera button. Pay before {fecha}: otherwise the booking is cancelled automatically.',
	vacChatSigueSinPlazo: 'Pay the owner directly with the details below (Equipo Inmobiliario does not receive payments) and attach a photo of your receipt with the camera button. Pay before you arrive.',
	vacChatSigueReabierto: 'The host does not see your payment yet: check your transfer and attach your receipt again with the camera button before {fecha}. Our team reviews the booking with you.',
	vacChatSigueComprobante: 'Receipt sent: the host is reviewing it. Once they confirm your payment, you will see the address and directions here.',
	vacChatSiguePagada: 'All set! The address, map and directions are below.',
	vacChatSigueNo: 'You can pick other dates on the listing.', vacChatOtrasFechas: 'Pick other dates', vacChatSigueCancelada: 'If you have questions, write to us here.',
	vacChatLlegada: 'Arrival details', vacChatMapa: 'Open the map', vacChatHorario: 'Check-in from {entrada} · Check-out by {salida}', vacChatVisto: 'Seen',
	vacChatFoto: 'Attach a photo of your payment receipt', vacChatFotoGrande: 'We could not open that photo: send it as a JPG or PNG.', vacChatFotoTope: 'You already uploaded the maximum number of photos for this booking.', vacChatTope: 'This chat reached its maximum number of messages.', vacChatComprobante: 'Payment receipt',
	vacChatNota: 'Save this link to come back to your booking. The address appears here once your payment is received.',
	vacChatGuarda: 'Save this link to come back to your booking.', vacChatApartadas: 'Your dates are held: the host replies within 24 h.', vacChatSoloComprobante: 'Only photos of the payment receipt are accepted', vacChatTuReserva: 'Your booking {codigo}', vacChatEsperando: 'Waiting for a reply',
	vacChatPasoPedida: 'Requested', vacChatPasoConfirmada: 'Confirmed', vacChatPasoPaga: 'Pay', vacChatPasoLlegada: 'Arrival',
	vacChatVence: 'Due {cuando}', vacChatPagaYSube: 'Pay and upload your receipt', vacChatPagaAntes: 'Pay before you arrive', vacChatSubir: 'Upload receipt',
	vacChatOtraVez: 'Upload your receipt again', vacChatEnviado: 'Receipt sent', vacChatLoRevisa: 'The host is reviewing it',
	vacChatLlegas: 'You arrive on {dia}', vacChatDireccionAbajo: 'The address and directions are below', vacChatPagaDirecto: 'Pay the owner directly',
	vacChatCopiar: 'Copy details', vacChatCopiado: 'Details copied', vacChatTotal: 'Total', vacChatEvPidio: 'You requested to book', vacChatEvConfirmo: 'The host confirmed your booking',
	vacChatEvConfirmoEquipo: 'We confirmed your booking', vacChatEvPagado: 'Your payment was received', vacChatEnviando: 'Sending…', vacChatNoSeEnvio: 'Not sent · Retry',
	vacChatIrCita: 'Go to the quoted message', vacChatDatosPago: 'Payment details', vacChatCuadra: 'Matches', vacChatTraduccionAuto: 'Automatic translation',
	vacReglas: 'House rules', vacReglasGenerales: '', vacCancelacion: 'Cancellation', vacCancelacionGeneral: '',
	inicio: 'Home', propiedades: 'Properties', comprar: 'Buy', rentar: 'Rent', propiedadesVip: 'Luxury homes', verTodas: 'View all', porZona: 'Browse by area', porZonaTipo: 'Browse by area and type',
	preciosTitulo: 'Prices in {zona}', preciosRango: 'Price range', preciosMediana: 'Median price', preciosPorM2: 'Median price per\u00a0m²', preciosPorFt2: 'Median price per\u00a0sq\u00a0ft', preciosBase: 'Based on {n} listed prices in {moneda}.',
	abrirMenu: 'Open menu', enlaces: 'Links', zonas: 'Areas',
	vendeBoton: 'List your property', vendeQue: 'What do you want to sell or rent out?', vendeQuePh: 'House in zone 15, 3 bedrooms…', cerrarAviso: 'Close language notice',
	plantilla: 'Design based on a template by', escribenos: 'Message us on WhatsApp',
	buscarPropiedades: 'Search properties', buscar: 'Search', anterior: 'Previous', siguiente: 'Next', navCarrusel: 'Carousel navigation',
	deEstrellas: 'out of 5 stars', escribir: 'Message',
	resenasGoogle: 'Google reviews', verEnGoogle: 'See all on Google', dejarResena: 'Write a review', resenasTotal: 'reviews',
	basadoEn: 'Based on', leerMas: 'Read more', leerMenos: 'Read less', verResena: 'View review', publicadaEn: 'Posted on', anonimo: 'Google user',
	enVenta: 'For sale', enRenta: 'For rent', enVacacional: 'Vacation rental', verDetalles: 'View details', precioRebajado: 'Price reduced', antes: 'Was', precioConsultar: 'Price on request', mes: '/mo',
	habitacion: 'bed', habitaciones: 'beds', bano: 'bath', banos: 'baths',
	nombre: 'Full name', telefono: 'Phone / WhatsApp', codigoPais: 'Country code', telefonoPh: '555 123 4567', correo: 'Email', mensaje: 'Message',
	fechaVisita: 'Date (optional)', tipoVisita: 'Visit type', presencial: 'In person', videollamada: 'Video tour',
	enviar: 'Send', trampa: 'Leave blank', msgInteres: 'Hi, I\'m interested in "{titulo}". Could you send me more information?',
	asesorInmobiliario: 'Real estate advisor', correoBtn: 'Email', msgAsesor: 'Hi {nombre}, I\'m interested in "{titulo}".',
	busquedaAvanzada: 'Advanced search', lugar: 'Location', lugarPh: 'Zone or town', departamento: 'Department', todosDepartamentos: 'All departments',
	municipio: 'Town', municipioDe: 'Town · {dep}', sinResultadosGrupo: 'No results', precio: 'Price', moneda: 'Currency', minimo: 'Min', maximo: 'Max',
	masFiltros: 'More filters', residencial: 'Community or neighborhood',
	iaFrase: 'Describe what you are looking for', iaFrasePh: '3-bedroom house in Zona 15 up to US$ 400,000', iaBuscar: 'Search with this description',
	iaNota: 'AI only picks filters; the homes you see are the published ones.', iaError: "I couldn't understand that: use the filters", areaM2: 'Area m²', fCondicion: 'Condition', entregaMes: 'delivery {mes}', verTodasN: 'See all ({n})',
	quitar: 'Remove', desde: 'From', hasta: 'Up to', filtrosPuestos: 'Advanced search ({n} filters on)', vacacionalCorto: 'Vacation',
	operacion: 'Listing type', todas: 'All', todos: 'All', venta: 'For sale', renta: 'For rent', vacacional: 'Vacation rental',
	tipo: 'Property type', zona: 'Area', ordenar: 'Sort by', recientes: 'Newest', precioAsc: 'Price: low to high', precioDesc: 'Price: high to low',
	precioMax: 'Max price', limpiar: 'Clear', propiedad: 'property', propiedadesN: 'properties',
	sinResultados: 'No properties match those filters.', listadoVacio: 'There are no properties here yet.', verTodasPropiedades: 'See all properties', cuentanos: 'Tell us what you are looking for', teAyudamos: 'and we will help.',
	paginacion: 'Pagination', noEncuentras: "Can't find what you need? We'll search for you",
	calcTitulo: 'Estimate your monthly payment', enganche: 'Down %', tasa: 'Interest %', anios: 'Years',
	calcNota: 'Estimate only; the final payment depends on the lender. We can help you explore financing options.',
	rentaTitulo: 'What could it earn as a rental?', rentaIntro: 'Estimate what you would keep each month if you buy it to rent out.',
	rentaPrecio: 'Purchase price', rentaMensual: 'Monthly rent', rentaMoneda: 'Currency', rentaUso: 'Use', rentaRegimen: 'Your tax regime', rentaRegPequeno: 'Small taxpayer (5%)', rentaRegGeneral: 'General (12% VAT + 5% income tax)', rentaRegNinguno: 'No taxes', rentaLimitePeq: 'At this rent you go over the small-taxpayer limit ({limite} a year): the general regime applies.',
	rentaHabitacional: 'Residential', rentaMixto: 'Mixed use', rentaComercial: 'Commercial',
	rentaSugerida: 'Suggested rent based on a typical market yield. Change it if you already know what you would charge.',
	rentaSupuestos: 'Adjust assumptions', rentaVacancia: 'Vacancy (% of the year without a tenant)', rentaGastos: 'Operating costs (% of rent collected)',
	rentaPlazoContrato: 'Lease term', rentaPlazoAnio: '1 year', rentaPlazoAnios: '{n} years',
	rentaNetoMensual: 'Estimated net monthly income', rentaRendNeto: 'Net annual yield', rentaRendBruto: 'Gross yield',
	rentaEscenarios: 'If the rent changes', rentaEscRenta: 'Rent', rentaEscNeto: 'Net per month', rentaEscRend: 'Yield',
	rentaMenos10: '−10%', rentaActual: 'Current', rentaMas10: '+10%',
	rentaVacio: 'Enter the price and the monthly rent to see the estimate.',
	rentaDesgloseTitulo: 'How it’s calculated (first year)', rentaDBruta: 'Rent for the year', rentaDEfectivo: 'Effective income', rentaDVacancia: 'Vacancy', rentaDGastos: 'Operating costs',
	rentaDIusi: 'Property tax (IUSI)', rentaDComision: 'Leasing commission (prorated)', rentaDExento: 'Exempt', rentaDIsr: 'Income tax (5%; 7% above Q 30,000 a month)', rentaDIvaPeq: 'VAT, small taxpayer 5%', rentaDIvaGen: '12% VAT you charge the tenant separately', rentaDNeto: 'You keep per year', rentaDNetoMes: 'Per month',
	rentaIva: '12% VAT: the tenant pays it on top of the rent (about {monto} per month). It is not your cost.',
	rentaNota: 'Taxes follow the regime you choose; your accountant can tell you which one is yours. Includes the leasing commission (months of rent according to the lease term, plus VAT), paid when the lease is signed and spread here over the years of the lease.',
	rentaAviso: 'Reference estimate only; this is not financial or tax advice.',
	rentaCta: 'Ask an advisor for a full analysis',
	rentaListo: 'Done: we added the estimate to your message. Fill in your details and send it.',
	rentaResumen: 'Hi, I would like a full rental investment analysis.\nPrice: {precio}\nRent: {renta} per month\nUse: {uso}\nEstimated net income: {neto} per month\nNet yield: {rend} per year (gross {bruto})\nAssumptions: vacancy {vacancia}%, costs {gastos}%\nFirst year: rent {bruta} − vacancy {vacMonto} = effective income {efectivo} − costs {gastosMonto} − IUSI {iusi}{comisionResta} − income tax {isr}{ivaResta} = you keep {netoAnual}{ivaNota}',
	rentaPagTitulo: 'Rental calculator', rentaPagMeta: 'Rental calculator: how much does a rental property earn?',
	rentaPagDesc: 'Estimate the net monthly income and yield of a rental property in Guatemala, including vacancy, costs, property tax and income tax.',
	rentaPagLead: 'Enter the property price and the rent you expect to charge. We show what you keep each month after vacancy, costs and taxes.',
	rentaPagForm: 'Ask for your full analysis', rentaPagFormTexto: 'An advisor reviews the numbers, the tax regime and properties that fit your goal with you.',
	rentaLink: 'Rental calculator',
	fTipo: 'Type', fOperacion: 'Listing', fEstado: 'Status', fHabitaciones: 'Bedrooms', fBanos: 'Bathrooms', fParqueos: 'Parking',
	fConstruccion: 'Interior', fTerreno: 'Lot size', fNiveles: 'Floors', fAnio: 'Year built', fMantenimiento: 'Maintenance fee', fUbicacion: 'Location', fPrecioM2: 'Price per sq ft', fCodigo: 'Listing ID',
	compartir: 'Share', compartirWa: 'Share on WhatsApp', compartirFb: 'Share on Facebook', copiarEnlace: 'Copy link',
	verFotosN: 'View all {n} photos', caracteristicas: 'Property details', anteriorFoto: 'Previous photo', siguienteFoto: 'Next photo',
	descripcion: 'Overview', amenidades: 'Amenities', video: 'Video', ubicacion: 'Location', videoDe: 'Video of', mapaDe: 'Map of',
	agendaVisita: 'Schedule a tour (in person or video)', agendarVisita: 'Schedule a tour', llamar: 'Call', quieroInfo: 'Request information', similares: 'Similar properties',
	msgWaFicha: 'Hi, I\'m interested in "{titulo}" ({url}).',
	avisoVendida: 'This property has been sold', avisoRentada: 'This property has been rented',
	avisoCerradaTexto: 'It\'s no longer on the market, but we have similar options. Tell us what you\'re looking for and we\'ll send them your way.',
	verSimilares: 'See similar properties', buscasParecida: 'Looking for something similar?',
	noDisponibleTitulo: 'This property is no longer available',
	noDisponibleTexto: 'It\'s not for sale or rent right now. Browse other options or message us and we\'ll help you find something similar.',
	msgWaCerrada: 'Hi, I saw "{titulo}" ({url}), which is no longer available. Do you have something similar?',
	vipIntro: 'A curated selection of exceptional homes in Guatemala, with personal attention from first call to closing.',
	vipPronto: 'New luxury listings are coming soon.', contactanos: 'Contact us', paraConocerlas: 'to see them first.',
	vipTitulo: 'Luxury homes for sale in Guatemala', vipDesc: 'Exclusive homes and estates in Guatemala with personalized service, video tours and remote buying support.',
	masVip: 'More luxury homes', propiedadExclusiva: 'Exclusive listing', hablarAsesor: 'Talk to an advisor', agendarPrivada: 'Book a private tour',
	laPropiedad: 'The home', unica: 'Why it stands out', galeria: 'Gallery', verFoto: 'View photo',
	galeriaFotos: 'Photo gallery', cerrar: 'Close',
	pqTitulo: 'Questions', pqNota: 'Answers written by our team.', pqEscribe: 'Type your question', pqPreguntar: 'Ask', pqVolver: 'Back', pqTodas: 'See all questions', pqSirvio: 'Did this help?', pqSi: 'Yes', pqNo: 'No', pqNada: 'We don\'t have that answer yet.',
	vipContactoTexto: 'Leave your details and an advisor will arrange an in-person or live video tour at a time that works for you, including from the US.',
	msgWaVip: 'Hi, I\'m interested in the luxury listing "{titulo}" ({url}).',
	blog: 'Blog', blogPronto: 'Articles about buying property in Guatemala are coming soon.',
	blogTitulo: 'Guatemala real estate blog', blogDesc: 'Guides for US buyers: owning property in Guatemala as a foreigner, buying remotely, costs, areas and financing.',
	blogLead: 'Looking for a home in Guatemala? Get free advice', masArticulos: 'More articles',
	noEncontrada: 'Page not found', noExiste: "The page you're looking for doesn't exist or the property is no longer available.", verPropiedades: 'View properties',
	duenosTitulo: 'Owners and partner agents', duenosLead: 'Your portal is now your dashboard',
	duenosTexto: 'What you used to see here (how your property is doing, inquiries, showings and offers) is now in your dashboard, together with all your properties. Sign in with your email and your password.',
	duenosEntrar: 'Go to my dashboard', duenosPrimeraVez: 'First time? Ask your agent for access: you will get an email to set your password.',
	duenosPedir: 'Ask for access', duenosMsgWa: 'Hi, I would like access to my owner dashboard.',
	otroIdioma: 'ES', otroIdiomaLabel: 'Ver esta página en español',
	jsErrorDatos: 'Please enter your name and a valid phone number.', jsErrorCorreo: 'Please check your email (e.g. name@email.com).',
	jsGracias: 'Thank you! We received your request and an advisor will contact you shortly.',
	jsFallo: 'We couldn\'t send the form.', jsSinChat: 'We received your request, but we couldn\'t open its chat: we will contact you.', jsSoy: 'Hi, my name is ', jsVisita: ' I would like to visit on ', jsTel: ' My phone: ',
	cerrarFiltros: 'Close filters', jsVer: 'Show',
	jsUna: '1 property', jsVarias: ' properties',
	jsCuota: 'Estimated payment: ', jsAlMes: ' per month', jsEnganche: 'Down payment ', jsPrestamo: ' · Loan '
};

export const TEXTOS = { es: ES, en: EN };

// Textos que no se editan desde el panel (códigos de idioma y formato).
const TECNICOS = new Set(['htmlLang', 'ogLocale', 'dateLocale', 'otroIdioma']);

// Grupos del editor "Textos del sitio" del panel. Lo que no esté aquí aparece en "Otros".
export const GRUPOS_TEXTOS = [
	['Menú y pie de página', ['inicio', 'propiedades', 'comprar', 'rentar', 'propiedadesVip', 'verTodas', 'enlaces', 'zonas', 'vendeBoton', 'vendeQue', 'vendeQuePh', 'cerrarAviso', 'plantilla', 'escribenos']],
	['Tarjetas y botones', ['buscarPropiedades', 'buscar', 'escribir', 'enVenta', 'enRenta', 'enVacacional', 'verDetalles', 'precioRebajado', 'antes', 'precioConsultar', 'mes', 'habitacion', 'habitaciones', 'bano', 'banos', 'asesorInmobiliario', 'correoBtn', 'anterior', 'siguiente']],
	['Formularios', ['nombre', 'telefono', 'telefonoPh', 'correo', 'mensaje', 'fechaVisita', 'tipoVisita', 'presencial', 'videollamada', 'enviar', 'jsErrorDatos', 'jsErrorCorreo', 'jsGracias', 'jsFallo', 'jsSinChat']],
	['Mensajes de WhatsApp', ['msgInteres', 'msgAsesor', 'msgWaFicha', 'msgWaCerrada', 'msgWaVip', 'jsSoy', 'jsVisita', 'jsTel']],
	['Listados y búsqueda', ['busquedaAvanzada', 'lugar', 'lugarPh', 'departamento', 'todosDepartamentos', 'municipio', 'municipioDe', 'sinResultadosGrupo', 'precio', 'moneda', 'minimo', 'maximo', 'masFiltros', 'residencial', 'iaFrase', 'iaFrasePh', 'iaBuscar', 'iaNota', 'iaError', 'areaM2', 'fCondicion', 'entregaMes', 'verTodasN', 'quitar', 'desde', 'hasta', 'filtrosPuestos', 'vacacionalCorto', 'operacion', 'todas', 'todos', 'venta', 'renta', 'vacacional', 'tipo', 'zona', 'ordenar', 'recientes', 'precioAsc', 'precioDesc', 'precioMax', 'limpiar', 'propiedad', 'propiedadesN', 'sinResultados', 'listadoVacio', 'verTodasPropiedades', 'cuentanos', 'teAyudamos', 'noEncuentras', 'cerrarFiltros', 'jsVer', 'jsUna', 'jsVarias']],
	['Ficha de propiedad', ['verFotosN', 'caracteristicas', 'anteriorFoto', 'siguienteFoto', 'descripcion', 'amenidades', 'video', 'ubicacion', 'agendaVisita', 'agendarVisita', 'llamar', 'quieroInfo', 'similares', 'fTipo', 'fOperacion', 'fEstado', 'fHabitaciones', 'fBanos', 'fParqueos', 'fConstruccion', 'fTerreno', 'fNiveles', 'fAnio', 'fMantenimiento', 'fUbicacion', 'fPrecioM2', 'fCodigo', 'compartir', 'compartirWa', 'compartirFb', 'copiarEnlace']],
	['Preguntas', ['pqTitulo', 'pqNota', 'pqEscribe', 'pqPreguntar', 'pqVolver', 'pqTodas', 'pqSirvio', 'pqSi', 'pqNo', 'pqNada']],
	['Propiedad vendida o no disponible', ['avisoVendida', 'avisoRentada', 'avisoCerradaTexto', 'verSimilares', 'buscasParecida', 'noDisponibleTitulo', 'noDisponibleTexto']],
	['Calculadora de cuota', ['calcTitulo', 'enganche', 'tasa', 'anios', 'calcNota', 'jsCuota', 'jsAlMes', 'jsEnganche', 'jsPrestamo']],
	['Calculadora de renta', ['rentaTitulo', 'rentaIntro', 'rentaPrecio', 'rentaMensual', 'rentaMoneda', 'rentaUso', 'rentaRegimen', 'rentaRegPequeno', 'rentaRegGeneral', 'rentaRegNinguno', 'rentaLimitePeq', 'rentaHabitacional', 'rentaMixto', 'rentaComercial', 'rentaSugerida', 'rentaSupuestos', 'rentaVacancia', 'rentaGastos', 'rentaPlazoContrato', 'rentaPlazoAnio', 'rentaPlazoAnios', 'rentaNetoMensual', 'rentaRendNeto', 'rentaRendBruto', 'rentaEscenarios', 'rentaEscRenta', 'rentaEscNeto', 'rentaEscRend', 'rentaMenos10', 'rentaActual', 'rentaMas10', 'rentaVacio', 'rentaDesgloseTitulo', 'rentaDBruta', 'rentaDVacancia', 'rentaDEfectivo', 'rentaDGastos', 'rentaDIusi', 'rentaDComision', 'rentaDExento', 'rentaDIsr', 'rentaDIvaPeq', 'rentaDIvaGen', 'rentaDNeto', 'rentaDNetoMes', 'rentaIva', 'rentaNota', 'rentaAviso', 'rentaCta', 'rentaListo', 'rentaResumen', 'rentaPagTitulo', 'rentaPagMeta', 'rentaPagDesc', 'rentaPagLead', 'rentaPagForm', 'rentaPagFormTexto', 'rentaLink']],
	['Renta vacacional', ['vlBuscar', 'vlComo', 'vlPaso1', 'vlPaso2', 'vlPaso3', 'vlSinCasas', 'vacTitulo', 'vacPorNoche', 'vacImpuestos', 'vacImpuestosCorto', 'vacFinde', 'vacCalendario', 'vacMesAnterior', 'vacMesSiguiente', 'vacLlegada', 'vacSalida', 'vacCheckIn', 'vacCheckOut', 'vacSinFecha', 'vacHuespedes', 'vacHuesped1', 'vacHuespedesN', 'vacMinimo', 'vacMinimoGlobo', 'vacOcupado', 'vacOcupadoCelda', 'vacSoloSalida', 'vacSoloSalidaCelda', 'vacSoloSalidaGlobo', 'vacDiaOcupado', 'vacYaPediste', 'vacFechasYaNo', 'vacPrecioCambio', 'vacEntreOcupadas', 'vacNuevaLlegada', 'vacLlegadaElegida', 'vacSalidaElegida', 'vacNoDisponible', 'vacEligeLlegada', 'vacEligeSalida', 'vacSalidaDesde', 'vacCambiarLlegada', 'vacVerMes', 'vacSinSalida', 'vacEnMinimo', 'vacNoche1', 'vacNochesN', 'vacLimpieza', 'vacIva', 'vacInguat', 'vacTotal', 'vacDeposito', 'vacDepositoNota', 'vacVerNoches', 'vacBorrar', 'vacPausada', 'vacSolicitar', 'vacEligeFechas', 'vacBotonLlegada', 'vacBotonSalida', 'vacBotonPersonas', 'vacCuantas', 'vacPasos', 'vacPasoFechas', 'vacPasoPersonas', 'vacPasoDatos', 'vacSinCobro', 'vacErrFechas', 'vacErrOcupada', 'vacErrMinimo', 'vacErrMaximo', 'vacErrPasado', 'vacResumen', 'vacCodigo', 'vacReservar', 'fNochesMin', 'fCamas', 'fMascotas', 'fLimpieza', 'vacAntes', 'vacMascotasSi', 'vacMascotasNo', 'vacComoLlegar', 'vacReglas', 'vacReglasGenerales', 'vacCancelacion', 'vacCancelacionGeneral']],
	['Propiedades VIP', ['vipTitulo', 'vipDesc', 'vipIntro', 'vipPronto', 'contactanos', 'paraConocerlas', 'masVip', 'propiedadExclusiva', 'hablarAsesor', 'agendarPrivada', 'laPropiedad', 'unica', 'galeria', 'verFoto', 'galeriaFotos', 'vipContactoTexto']],
	['Blog y página no encontrada', ['blog', 'blogTitulo', 'blogDesc', 'blogLead', 'blogPronto', 'leerMas', 'masArticulos', 'noEncontrada', 'noExiste', 'verPropiedades']],
	['Página de propietarios', ['duenosTitulo', 'duenosLead', 'duenosTexto', 'duenosEntrar', 'duenosPrimeraVez', 'duenosPedir', 'duenosMsgWa']]
];

// Valores originales, para mostrarlos en el panel como referencia.
export function textosPorDefecto() {
	const limpiar = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => typeof v === 'string' && !TECNICOS.has(k)));
	return { es: limpiar(ES), en: limpiar(EN), grupos: GRUPOS_TEXTOS };
}

// Aplica los textos personalizados del panel (settings/site → textos.es / textos.en).
export function aplicarTextos(personalizados) {
	for (const [lang, base] of Object.entries(TEXTOS)) {
		const propios = (personalizados && personalizados[lang]) || {};
		for (const [k, v] of Object.entries(propios)) {
			if (typeof base[k] === 'string' && !TECNICOS.has(k) && typeof v === 'string' && v.trim()) base[k] = v;
		}
	}
}

// Reemplaza {titulo}, {nombre}, {url} en los mensajes.
export function fmt(texto, datos) {
	return String(texto || '').replace(/\{(\w+)\}/g, (m, k) => (datos && datos[k] != null ? datos[k] : m));
}

// Textos que necesita el JavaScript del navegador.
export function textosCliente(lang) {
	const t = TEXTOS[lang] || ES;
	return Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith('js') || k === 'escribenos'));
}

export const TIPOS_EN = {
	casa: 'House', apartamento: 'Condo / apartment', terreno: 'Land', oficina: 'Office', local: 'Retail space', bodega: 'Warehouse', finca: 'Farm / estate'
};

export const ESTADOS_EN = Object.fromEntries(ESTADOS_PROPIEDAD.map((e) => [e.valor, e.en]));

export { M2_A_FT2, M2_A_V2 } from '../../admin/js/formato.js';
