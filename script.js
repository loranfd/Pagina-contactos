const urlApi = 'https://script.google.com/macros/s/AKfycbxfgVF2jS07FgjMU4Y3J6pnX4A_yVRI4E8I9MbejsqUMXuS064GxundZocdQsexXik/exec';

const offsetFilas = 1;

let contactosData = [];
let originalContactosData = []; // Nueva variable para datos originales
let sortColumn = null;
let sortDirection = 1;

function formatearFecha(fechaStr) {
  if (!fechaStr) return '';
  const f = new Date(fechaStr);
  return f.toLocaleDateString('es-ES') + ' ' + f.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatearSoloFecha(fechaStr) {
  if (!fechaStr) return '';
  const f = new Date(fechaStr);
  return f.toLocaleDateString('es-ES');
}

async function actualizarFila(id, datos) {
  try {
    const datosConId = { ...datos, ID: id, action: 'saveFormData' };
    const response = await fetch(urlApi, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(datosConId)
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error HTTP: ${response.status} - ${errorText}`);
    }
    const result = await response.json();
    if (result.status !== 'success') {
      throw new Error(result.message || 'Error al actualizar fila');
    }
    return result;
  } catch (e) {
    console.error('Error al actualizar fila:', e);
    throw new Error('Error al actualizar fila: ' + e.message);
  }
}

async function obtenerFilaPorId(id) {
  try {
    const response = await fetch(`${urlApi}?id=${encodeURIComponent(id)}`);
    const result = await response.json();
    if (result.status !== 'success') throw new Error(result.message || 'Error al obtener fila');
    return result.data;
  } catch (e) {
    console.error('Error al obtener fila:', e);
    throw e;
  }
}

async function marcarCampo(campo, id, valor) {
  try {
    let valorProcesado;
    if (['Prioridad', 'Llamado', 'Respondido', 'NoContestados'].includes(campo)) {
      valorProcesado = String(valor).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    } else {
      valorProcesado = String(valor);
    }
    const response = await fetch(`${urlApi}?marcar=${encodeURIComponent(campo + ':' + id + ':' + valorProcesado)}`, {
      method: 'POST',
    });
    const result = await response.json();
    if (result.status !== 'success') throw new Error(result.message || `Error al marcar ${campo}`);
    return result;
  } catch (e) {
    console.error(`Error al marcar ${campo}:`, e);
    throw e;
  }
}

async function marcarLlamado(id, valor) {
  return marcarCampo("Llamado", id, valor);
}

async function marcarRespondido(id, valor) {
  return marcarCampo("Respondido", id, valor);
}

async function marcarNotas(id, notas) {
  return marcarCampo("Notas", id, notas);
}

async function eliminarFila(id) {
  try {
    const response = await fetch(`${urlApi}?deleteRow=${encodeURIComponent(id)}`, {
      method: 'POST',
    });
    const result = await response.json();
    if (result.status !== 'success') {
      throw new Error(result.message || 'Error al eliminar fila');
    }
    return result;
  } catch (e) {
    console.error('Error al eliminar fila:', e);
    throw new Error('Error al eliminar fila: ' + e.message);
  }
}

function crearBoton({ fondo, borde, textoColor, texto, extra = {}, onClick }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-sm';
  btn.innerHTML = texto;
  btn.style.backgroundColor = fondo;
  btn.style.border = `2px solid ${borde}`;
  btn.style.color = textoColor;
  btn.style.borderRadius = '6px';
  btn.style.padding = '4px 11px';
  btn.style.fontWeight = '500';
  btn.style.fontSize = '12px'; 
  btn.style.minWidth = '60px';
  btn.style.height = '29px';
  btn.style.cursor = 'pointer';
  btn.style.transition = 'background-color 0.3s ease, color 0.3s ease';
  Object.assign(btn.style, extra);
  if (onClick) btn.addEventListener('click', onClick);
  return btn;
}

document.getElementById('btnCrearFicha').addEventListener('click', () => {
  window.open('crearficha.html', '_blank');
});

function crearBotonLlamado(id, estado) {
  const colorRojo = '#f28b82', bordeRojo = '#d9534f';
  const colorVerde = '#81c995', bordeVerde = '#4cae4c';
  const esLlamado = estado === true || estado === 'Sí';
  const btn = crearBoton({
    fondo: esLlamado ? colorVerde : colorRojo,
    borde: esLlamado ? bordeVerde : bordeRojo,
    textoColor: '#fff',
    texto: esLlamado ? 'Sí' : 'No',
    onClick: async function () {
      const textoActual = this.innerText.trim();
      const nuevoEstado = textoActual === 'Sí' ? 'No' : 'Sí';
      const nuevoEstadoNormalized = nuevoEstado.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      this.disabled = true;
      this.innerHTML = `<div class="spinner-border spinner-border-sm text-warning" role="status"><span class="visually-hidden">Cargando...</span></div>`;
      try {
        await marcarLlamado(id, nuevoEstadoNormalized);
        const filaData = await obtenerFilaPorId(id);
        const tr = document.querySelector(`tr[data-id="${id}"]`);
        if (!tr) return;
        const tdLlamado = tr.querySelector('.td-llamado');
        tdLlamado.innerHTML = '';
        tdLlamado.appendChild(crearBotonLlamado(id, filaData['Llamado']));
        const tdRespondido = tr.querySelector('.td-respondido');
        tdRespondido.innerHTML = ''; // Corrección: refrescar como botón normal
        tdRespondido.appendChild(crearBotonRespondido(id, filaData['Respondido']));
        const tdSeguimiento = tr.querySelector('.td-seguimiento');
        tdSeguimiento.innerHTML = '';
        tdSeguimiento.appendChild(crearBotonSeguimiento(id, filaData['Respondido'], filaData['NoContestados']));
        const tdEstado = tr.querySelector('.td-estado');
        tdEstado.textContent = filaData['Estado'] || 'Pendiente';
        this.disabled = false;
      } catch (e) {
        this.innerText = textoActual;
        this.disabled = false;
        alert('Error al marcar Llamado: ' + e.message);
      }
    }
  });
  return btn;
}

function crearBotonRespondido(id, estado) {
  const tr = document.querySelector(`tr[data-id="${id}"]`);
  const td = tr?.querySelector('.td-respondido');
  const btn = crearBoton({
    fondo: estado === 'Sí' ? '#81c995' : (estado === 'No' ? '#f28b82' : '#f7b267'),
    borde: estado === 'Sí' ? '#4cae4c' : (estado === 'No' ? '#d9534f' : '#e08e0b'),
    textoColor: '#fff',
    texto: estado || 'Pendiente',
    onClick: () => {
      if (!td) return;
      mostrarOpcionesRespondido(td, id);
    }
  });
  if (td) {
    td.innerHTML = '';
    td.appendChild(btn);
  }
  return btn;
}

function mostrarOpcionesRespondido(td, id) {
  td.innerHTML = '';
  const contenedor = document.createElement('div');
  contenedor.className = 'd-flex gap-1';
  ['Sí', 'No'].forEach(valor => {
    const btn = document.createElement('button');
    btn.className = `btn btn-sm ${valor === 'Sí' ? 'btn-success' : 'btn-danger'}`;
    btn.innerHTML = valor === 'Sí' ? '<i class="bi bi-check-lg"></i>' : '<i class="bi bi-x-lg"></i>';
    btn.addEventListener('click', async () => {
      const tr = document.querySelector(`tr[data-id="${id}"]`);
      if (!tr) return;
      const tdRespondido = tr.querySelector('.td-respondido');
      const tdLlamado = tr.querySelector('.td-llamado');
      const tdSeguimiento = tr.querySelector('.td-seguimiento');
      const tdEstado = tr.querySelector('.td-estado');
      tdRespondido.innerHTML = '';
      tdRespondido.appendChild(crearBotonRespondido(id, valor));
      try {
        const valorNorm = valor.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        await marcarRespondido(id, valorNorm);
        if (valorNorm === 'si') {
          await marcarLlamado(id, 'si');
        }
        const filaData = await obtenerFilaPorId(id);
        tdLlamado.innerHTML = '';
        tdLlamado.appendChild(crearBotonLlamado(id, filaData['Llamado']));
        tdSeguimiento.innerHTML = '';
        tdSeguimiento.appendChild(crearBotonSeguimiento(id, filaData['Respondido'], filaData['NoContestados']));
        tdEstado.textContent = filaData['Estado'] || 'Pendiente';
      } catch (e) {
        alert('Error al actualizar Respondido y Llamado: ' + e.message);
      }
    });
    contenedor.appendChild(btn);
  });
  td.appendChild(contenedor);
}

function crearBotonPrioridad(id, prioridad) {
  const niveles = ['Baja', 'Media', 'Alta'];
  const prioridadNormal = normalizarPrioridad(prioridad);
  const selected = niveles.indexOf(prioridadNormal);
  const contenedor = document.createElement('div');
  contenedor.className = 'td-prioridad';
  contenedor.style.display = 'inline-flex';
  contenedor.style.alignItems = 'center';
  contenedor.style.gap = '6px';
  contenedor.style.userSelect = 'none';
  const estrellas = [];
  function pintarHover(idx) {
    estrellas.forEach((estrella, i) => {
      if (i <= idx) {
        estrella.style.color = '#cc9a06';
        estrella.style.transform = 'scale(1.15)';
      } else {
        estrella.style.color = estrella.classList.contains('activa') ? '#ffc107' : '#ccc';
        estrella.style.transform = 'scale(1)';
      }
    });
  }
  function pintarNormal() {
    estrellas.forEach((estrella, i) => {
      estrella.style.color = estrella.classList.contains('activa') ? '#ffc107' : '#ccc';
      estrella.style.transform = 'scale(1)';
    });
  }
  for (let i = 0; i < 3; i++) {
    const estrella = document.createElement('span');
    // Si no hay prioridad marcada, todas vacías:
    estrella.innerHTML = selected >= 0 && i <= selected ? '★' : '☆';
    if (selected >= 0 && i <= selected) estrella.classList.add('activa');
    estrella.title = niveles[i]; // Corrección: eliminado duplicado
    estrella.style.fontSize = '1.7em';
    estrella.style.cursor = 'pointer';
    estrella.addEventListener('mouseenter', () => pintarHover(i));
    estrella.addEventListener('mouseleave', () => pintarNormal());
    estrella.addEventListener('click', async () => {
      try {
        await marcarCampo("Prioridad", id, niveles[i]);
        const filaData = await obtenerFilaPorId(id);
        const tr = document.querySelector(`tr[data-id="${id}"]`);
        if (!tr) return;
        const tdPrioridad = tr.querySelector('.td-prioridad');
        tdPrioridad.innerHTML = '';
        tdPrioridad.appendChild(crearBotonPrioridad(id, filaData['Prioridad']));
        const tdEstado = tr.querySelector('.td-estado');
        tdEstado.textContent = filaData['Estado'] || 'Pendiente';
      } catch (e) {
        alert('Error al actualizar Prioridad: ' + e.message);
      }
    });
    estrellas.push(estrella);
    contenedor.appendChild(estrella);
  }
  pintarNormal();
  return contenedor;
}

function normalizarPrioridad(p) {
  if (!p || !p.trim()) return null;
  p = p.trim().toLowerCase();
  if (p === 'baja') return 'Baja';
  if (p === 'media') return 'Media';
  if (p === 'alta') return 'Alta';
  return null;
}

function crearBotonSeguimiento(id, respondido, noContestados) {
  const esRespondido = respondido === 'Sí';
  const span = document.createElement('span');
  span.style.cursor = 'pointer';
  span.style.fontSize = '1em';
  span.style.userSelect = 'none';
  span.style.color = '#333';
  span.style.display = 'flex';
  span.style.width = '100%'; 
  span.style.alignItems = 'center';
  span.style.gap = '0.15em';
  span.style.padding = '2px 4px';
  span.style.borderRadius = '4px';
  span.style.justifyContent = 'flex-start';

  const emojiSpan = document.createElement('span');
  emojiSpan.textContent = esRespondido ? '😊' : '😢';
  emojiSpan.style.fontSize = '1.7em';
  emojiSpan.style.lineHeight = '1';
  emojiSpan.style.display = 'inline-block';

  span.appendChild(emojiSpan);
  if (!esRespondido) {
    const numeroSpan = document.createElement('span');
    numeroSpan.textContent = `(${noContestados || 0})`;
    numeroSpan.style.fontSize = '0.85em';
    numeroSpan.style.lineHeight = '1';
    numeroSpan.style.fontWeight = '500';
    numeroSpan.style.userSelect = 'none';
    span.appendChild(numeroSpan);
  }
  span.title = esRespondido ? 'Respondido' : `${noContestados || 0} no contestados`;
  span.addEventListener('click', () => {
    const tr = document.querySelector(`tr[data-id="${id}"]`);
    const tdSeguimiento = tr.querySelector('.td-seguimiento');
    mostrarOpcionesSeguimiento(tdSeguimiento, id);
  });
  return span;
}

function mostrarOpcionesSeguimiento(td, id) {
  td.innerHTML = '';
  const contenedor = document.createElement('div');
  contenedor.className = 'd-flex gap-1';
  ['Sí', 'No'].forEach(valor => {
    const btn = document.createElement('button');
    btn.className = `btn btn-sm ${valor === 'Sí' ? 'btn-success' : 'btn-danger'}`;
    btn.innerHTML = valor === 'Sí' ? '😊' : '😢';
    btn.addEventListener('click', async () => {
      const tr = document.querySelector(`tr[data-id="${id}"]`);
      const tdRespondido = tr.querySelector('.td-respondido');
      const tdLlamado = tr.querySelector('.td-llamado');
      const tdSeguimiento = tr.querySelector('.td-seguimiento');
      const tdEstado = tr.querySelector('.td-estado');
      tdRespondido.innerHTML = '';
      tdRespondido.appendChild(crearBotonRespondido(id, valor));
      try {
        await marcarRespondido(id, valor.toLowerCase());
        const filaData = await obtenerFilaPorId(id);
        tdLlamado.innerHTML = '';
        tdLlamado.appendChild(crearBotonLlamado(id, filaData['Llamado']));
        tdSeguimiento.innerHTML = '';
        tdSeguimiento.appendChild(crearBotonSeguimiento(id, filaData['Respondido'], filaData['NoContestados']));
        tdEstado.textContent = filaData['Estado'] || 'Pendiente';
      } catch (e) {
        alert('Error al actualizar Seguimiento: ' + e.message);
      }
    });
    contenedor.appendChild(btn);
  });
  td.appendChild(contenedor);
}

// Función auxiliar para obtener solo el primer nombre y capitalizarlo
function obtenerNombreCapitalizado(nombreCompleto) {
  if (!nombreCompleto) return '';
  const primerNombre = nombreCompleto.trim().split(/\s+/)[0];
  return capitalizarPrimerasLetras(primerNombre);
}

// Función que genera el mensaje con solo el primer nombre capitalizado
function generarMensaje(nombreCompleto) {
  const nombreCapitalizado = obtenerNombreCapitalizado(nombreCompleto);
  const ahora = new Date();
  const horaEspaña = new Intl.DateTimeFormat('es-ES', { 
    timeZone: 'Europe/Madrid', 
    hour: '2-digit', 
    hour12: false 
  }).format(ahora);
  const hora = parseInt(horaEspaña, 10);
  const saludo = (hora >= 13) ? 'Buenas tardes' : 'Buenos días';

  return `${saludo} ${nombreCapitalizado},

En primer lugar, agradecerles su interés en Proyectopia. A continuación, adjunto información detallada de las viviendas industrializadas, eco eficientes y de diseño exclusivo Proyectopia.

Le resumo algunos aspectos relevantes de nuestro sistema constructivo:
• Diseño exclusivo (no hacemos dos viviendas iguales).
• Vivienda de consumo energético a cero (Pasivas).
• Condiciones de financiación mejoradas en distintas entidades.
• Plazo reducido (en 9 meses podría estar lista para entrar a vivir).
• Precio cerrado llave en mano. (A partir de 290.000€)

Con respecto a la parcela, será de gran utilidad conocer más datos, como la referencia catastral, la ordenanza de aplicación y el informe urbanístico, especialmente los siguientes parámetros urbanísticos:
• Edificabilidad.
• Ocupación.
• Retranqueos.
• Altura máxima.
• Condiciones estéticas: tipo de cubiertas, materiales,...
• Si toda la superficie de la parcela computa para la edificabilidad..

Ya por último, le facilito un enlace a nuestra nueva página web y a nuestra cuenta de Instagram, donde podrá encontrar mucha más información e imágenes.   

El siguiente paso es concretar una cita para comentar la propuesta económica, junto con el estudio de viabilidad de su futura vivienda adaptada a las características de su estilo de vida, gustos y necesidades; así como ver más ejemplos de casas proyectopia, tipos de acabados, etc. Le informo que podemos encajar una cita si ya disponemos de toda la información y encaja en el presupuesto.

Nos enorgullece informarle que somos la primera empresa en Galicia en certificar tres viviendas Passivhaus en Pontevedra. Adjunto se encontrarán los recientes reportajes de La Voz de Galicia y el Diario de Pontevedra en los que destacan nuestro compromiso con la excelencia, eficiencia, calidad e innovación en construcción. VIDEOS PROYECTOPIA.

Además, si ha tenido una experiencia positiva con nosotros y le ha gustado como le hemos informado, le invitamos a compartir su opinión otorgándonos cinco estrellas en Google.

Quedamos a la espera de su confirmación. Si necesita algo más no duden en ponerse en contacto conmigo.                       

Un cordial saludo

Atentamente,`;
}

function capitalizarPrimerasLetras(texto) {
  if (!texto) return '';
  return texto.split(/(\s+)/).map(token => {
    // Aquí consideramos que los tokens con espacios los dejamos iguales para mantener
    if (token.trim() === '') return token; // mantiene espacios y separadores
    // Capitalizar primera letra, manteniendo las tildes
    return token.charAt(0).toUpperCase() + token.slice(1);
  }).join('');
}

function mostrarContactos(contactos) {
  contactosData = contactos; // Actualiza contactosData con el conjunto actual (filtrado u ordenado)
  const tbody = document.querySelector('#tabla-contactos tbody');
  tbody.innerHTML = '';
  contactos.forEach((c, idx) => {
    const llamado = c['Llamado'] === 'Sí';
    const respondido = c['Respondido'] === 'Sí' ? 'Sí' : (c['Respondido'] === 'No' ? 'No' : null);
    const idPersona = c['ID'] || `contacto_${idx + 1}`;
    const nombre = c['your-name'] ? capitalizarPrimerasLetras(c['your-name']) : '';

    const telefonoRaw = String(c['tel-686'] || '');
    const telefono = telefonoRaw.match(/\d{9}/) ?
      telefonoRaw.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3') : telefonoRaw;

    // Fusionar terreno + ubicación y preparar enlace a Google Maps
    const terrenoValor = String(c['radio-188'] || '').toLowerCase();
    const ubicacionValor = (typeof c['ubicacion-terreno'] === 'string') ? c['ubicacion-terreno'].trim() : '';

    let textoUbicacionFinal;
    if (terrenoValor === 'no') {
      textoUbicacionFinal = 'Sin terreno';
    } else if (terrenoValor === 'si' || terrenoValor === 'sí') {
      textoUbicacionFinal = ubicacionValor ? ubicacionValor : 'Sin especificar';
    } else {
      textoUbicacionFinal = ubicacionValor || '';
    }

    let htmlUbicacion;
    // Solo enlazar si no es "Sin terreno" ni "Sin especificar"
    if (textoUbicacionFinal && textoUbicacionFinal !== 'Sin terreno' && textoUbicacionFinal !== 'Sin especificar') {
      const queryMaps = encodeURIComponent(textoUbicacionFinal);
      htmlUbicacion = `<a href="https://www.google.com/maps/search/?api=1&query=${queryMaps}"
                          target="_blank" rel="noopener noreferrer"
                          style="color: inherit; text-decoration: none; cursor: default;">
                        ${textoUbicacionFinal}
                      </a>`;
    } else {
      htmlUbicacion = textoUbicacionFinal;
    }

    const viviendaInteresadaRaw = c['vivienda-interesada']?.trim() || '';
    const viviendaInteresada = (viviendaInteresadaRaw === '—') ? '' : viviendaInteresadaRaw;

    const tipoVivienda = (viviendaInteresada !== '') ? 'Villas isla de Cortegada' : 'Vivienda normal';

    const inversion = c['number-419'] ?
      new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(c['number-419']) : '';

    // Crear fila principal
    const tr = document.createElement('tr');
    tr.dataset.id = idPersona;
    tr.innerHTML = `
      <td style="text-align:left;">${nombre}</td>
      <td>${tipoVivienda}</td>
      <td>${telefono}</td>
      <td>${htmlUbicacion}</td>
      <td>${inversion}</td>
      <td class="td-llamado"></td>
      <td class="td-respondido"></td>
      <td class="td-notas">
        <div class="d-flex gap-1">
          <input type="text" class="form-control form-control-sm" value="${c['Notas'] || ''}" style="max-width: 150px;">
          <button class="btn btn-sm btn-primary"><i class="bi bi-save"></i></button>
        </div>
      </td>
      <td class="td-seguimiento"></td>
      <td class="td-prioridad"></td>
      <td class="td-estado">${c['Estado'] || 'Pendiente'}</td>
      <td>
        <button class="btn btn-link btn-sm p-0 fw-bold" style="text-decoration:none;" data-toggle="detalle" data-idx="${idx}">
          <span style="font-size:1.1em;">▼</span> Detalles
        </button>
      </td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn btn-primary btn-sm" onclick="window.location.href='ficha.html?id=${idPersona}'">
            Ficha
          </button>
          <button class="btn btn-danger btn-sm btn-eliminar" data-id="${idPersona}">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);

    // Insertar botones en las celdas correspondientes
    tr.querySelector('.td-llamado').appendChild(crearBotonLlamado(idPersona, llamado));
    tr.querySelector('.td-respondido').appendChild(crearBotonRespondido(idPersona, respondido));
    tr.querySelector('.td-seguimiento').appendChild(crearBotonSeguimiento(idPersona, respondido, c['NoContestados']));
    tr.querySelector('.td-prioridad').appendChild(crearBotonPrioridad(idPersona, c['Prioridad']));

    // Guardar notas
    const inputNotas = tr.querySelector('.td-notas input');
    const btnGuardarNotas = tr.querySelector('.td-notas button');
    btnGuardarNotas.addEventListener('click', async () => {
      const notas = inputNotas.value;
      try {
        await marcarNotas(idPersona, notas);
        const filaData = await obtenerFilaPorId(idPersona);
        inputNotas.value = filaData['Notas'] || '';
        const tdEstado = tr.querySelector('.td-estado');
        tdEstado.textContent = filaData['Estado'] || 'Pendiente';
      } catch (e) {
        alert('Error al guardar Notas: ' + e.message);
      }
    });

    // Botón eliminar contacto
    const btnEliminar = tr.querySelector('.btn-eliminar');
    btnEliminar.addEventListener('click', async () => {
      if (confirm(`¿Desea eliminar el contacto de ${nombre}? Esta acción no se puede deshacer.`)) {
        try {
          btnEliminar.disabled = true;
          btnEliminar.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span>';
          await eliminarFila(idPersona);
          tr.remove();
          const datos = await cargarContactos();
          originalContactosData = datos; // Recargar originales después de eliminar
          contactosData = datos;
          mostrarContactos(datos); // Muestra todos después de eliminar (puedes cambiar si quieres mantener filtro)
        } catch (e) {
          alert('Error al eliminar contacto: ' + e.message);
          btnEliminar.disabled = false;
          btnEliminar.innerHTML = '<i class="bi bi-trash"></i>';
        }
      }
    });

    // Crear fila detalle expandible
    const trDetalle = document.createElement('tr');
    trDetalle.className = 'fila-detalle';
    trDetalle.style.display = 'none';

    trDetalle.innerHTML = `
      <td colspan="13" style="padding: 0; background:#f9f6ff;">
        <div class="detalle-contenedor"
          style="display: flex; gap: 1rem; flex-wrap: wrap; padding: 0.75rem 1rem;">

          <div class="detalle-info"
            style="min-width: 300px; flex: 1 1 300px; background: #e0dfff; border-radius: 8px; padding: 1rem;
                   box-shadow: 0 2px 6px rgba(108,92,231,0.2); font-size: 0.95rem; line-height: 1.4;
                   box-sizing: border-box; color: #000; text-align: left;">
            <div style="margin-bottom: 0.7rem; font-weight: 600; font-size: 1.05rem;
                        border-bottom: 1px solid #cbd5e1; padding-bottom: 0.3rem;">
              Detalles del contacto
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
              <div class="detalle-email" style="word-break: break-all;">${c['your-email'] || ''}</div>
              <a href="mailto:${c['your-email'] || ''}?subject=Información detallada - Proyectopía, viviendas ecoeficientes"
                style="background-color: #2563eb; color: white; padding: 6px 14px; border-radius: 6px;
                       font-weight: 600; text-decoration: none; font-size: 0.92rem; transition: background-color 0.3s ease;">
                Enviar email
              </a>
            </div>

            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem;">
              <div><b>Cualidades:</b> ${c['checkbox-374'] || ''}</div>
              <div><b>Plazo:</b> ${formatearSoloFecha(c['date-33'])}</div>
              <div><b>Plantas:</b> ${c['number-420'] || ''}</div>
              <div><b>Superficie:</b> ${c['number-421'] || ''}</div>
              <div><b>Dormitorios:</b> ${c['number-422'] || ''}</div>
              <div><b>Baños:</b> ${c['number-423'] || ''}</div>
              <div><b>Fecha:</b> ${formatearFecha(c['Fecha'])}</div>
              <div><b>Fecha Llamada:</b> ${formatearFecha(c['fecha-llamada'])}</div>
              <div><b>Fecha Mail:</b> ${formatearFecha(c['fecha-mail'])}</div>
              <div><b>Fecha Reunión:</b> ${formatearFecha(c['fecha-reunion'])}</div>
            </div>
          </div>

          <div class="detalle-mensaje"
            style="min-width: 300px; flex: 1 1 300px; background:#f3f4f6; border-radius:8px; padding:1rem;
                   box-shadow: 0 2px 6px rgba(108,92,231,0.1); font-size:.98rem; line-height:1.3;
                   display: flex; flex-direction: column; color: #000; text-align: left; box-sizing: border-box;">

            <div style="font-weight:600; font-size:1.03rem; margin-bottom:0.3rem; border-bottom:1px solid #cbd5e1; padding-bottom:0.18rem;">
              Mensaje para copiar
            </div>

            <div style="display: flex; justify-content: flex-end; margin-bottom: 0.3rem;">
              <button class="btn-copiar-mensaje"
                type="button"
                title="Copiar texto"
                style="background: none; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; padding:5px; min-width:28px; min-height:28px;">
                <!-- Icono SVG se asignará vía JS -->
              </button>
            </div>

            <textarea class="texto-mensaje" readonly
              style="width: 100%; height: 133px; resize: none; border-radius: 8px; border: 1px solid #d1d5db; padding: 0.5rem; font-family: monospace; font-size: 1rem;">
${generarMensaje(nombre)}</textarea>

            <div class="mensaje-copiado" aria-live="polite" role="alert"
              style="color: #16a34a; font-size: 0.97rem; font-weight: 600; margin-top: 0.4rem; opacity: 0; transition: opacity 0.3s ease; user-select: none; height: 1.2em;">
              ¡Texto copiado!
            </div>
          </div>
        </div>
      </td>
    `;

    // Iconos SVG para botón copiar y tick
    const copiarSVG = `
      <svg width="25" height="25" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="7" y="7" width="9" height="9" rx="2" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
        <rect x="4" y="4" width="9" height="9" rx="2" fill="#ffffff" stroke="#a3a3a3" stroke-width="1.2"/>
      </svg>
    `;
    const tickSVG = `
      <svg width="25" height="25" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 11.3L9.15 14.5L14.2 8.5" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;

    // Inicializar botón copiar e implementar evento
    const btnCopiar = trDetalle.querySelector('.btn-copiar-mensaje');
    const textareaMensaje = trDetalle.querySelector('.texto-mensaje');
    const mensajeCopiado = trDetalle.querySelector('.mensaje-copiado');

    btnCopiar.innerHTML = copiarSVG;

    btnCopiar.addEventListener('click', () => {
      const texto = textareaMensaje.value;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(texto).then(() => {
          btnCopiar.innerHTML = tickSVG;
          mensajeCopiado.style.opacity = '1';
          setTimeout(() => {
            btnCopiar.innerHTML = copiarSVG;
            mensajeCopiado.style.opacity = '0';
          }, 1600);
        });
      } else {
        textareaMensaje.select();
        try {
          if (document.execCommand('copy')) {
            btnCopiar.innerHTML = tickSVG;
            mensajeCopiado.style.opacity = '1';
            setTimeout(() => {
              btnCopiar.innerHTML = copiarSVG;
              mensajeCopiado.style.opacity = '0';
            }, 1600);
          } else {
            alert('No se pudo copiar el texto, por favor selecciónalo manualmente.');
          }
        } catch (e) {
          alert('Error al copiar, por favor selecciónalo manualmente.');
        }
      }
    });

    // Añadir la fila detalle
    tbody.appendChild(trDetalle);
  });
}

async function cargarContactos() {
  try {
    const response = await fetch(urlApi);
    const result = await response.json();
    if (result.status !== 'success') throw new Error(result.message || 'Error al cargar contactos');
    return result.data;
  } catch (error) {
    console.error('Error al cargar contactos:', error);
    throw error;
  }
}

async function cargarYMostrar() {
  try {
    const datos = await cargarContactos();
    originalContactosData = datos; // Guardar originales
    contactosData = datos;
    mostrarContactos(datos); // Muestra todos por defecto
  } catch (e) {
    document.querySelector('#tabla-contactos tbody').innerHTML =
      `<tr><td colspan="13" class="text-center text-danger">Error al cargar datos: ${e.message}</td></tr>`;
  }
}

// Nueva función para filtrar (corregida)
function aplicarFiltro() {
  const filtroSelect = document.getElementById('filtroVivienda');
  const filtro = filtroSelect.value;

  let contactosFiltrados;
  if (filtro === 'todos') {
    contactosFiltrados = originalContactosData;
  } else if (filtro === 'vivienda-normal') {
    contactosFiltrados = originalContactosData.filter(c => {
      const vi = c['vivienda-interesada']?.trim() || '';
      return vi === '' || vi === '—';
    });
  } else if (filtro === 'villas-isla') {
    contactosFiltrados = originalContactosData.filter(c => {
      const vi = c['vivienda-interesada']?.trim() || '';
      return vi !== '' && vi !== '—';
    });
  }

  mostrarContactos(contactosFiltrados); // Muestra el filtrado y actualiza contactosData
}

document.addEventListener('DOMContentLoaded', () => {
  cargarYMostrar();

  // Listeners para el filtro (solo 'change', dentro de DOMContentLoaded)
  const filtroSelect = document.getElementById('filtroVivienda');
  filtroSelect.addEventListener('change', aplicarFiltro);

  document.querySelectorAll('.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const column = th.dataset.sort;
      if (sortColumn === column) {
        sortDirection *= -1;
      } else {
        sortColumn = column;
        sortDirection = 1;
      }
      const sortedData = [...contactosData].sort((a, b) => {
        let valA = a[column] || '';
        let valB = b[column] || '';
        if (column === 'FechaSeguimiento') {
          valA = valA ? new Date(valA).getTime() : 0;
          valB = valB ? new Date(valB).getTime() : 0;
        } else if (column === 'Prioridad') {
          valA = normalizarPrioridad(valA);
          valB = normalizarPrioridad(valB);
          const order = { 'Alta': 3, 'Media': 2, 'Baja': 1 };
          valA = order[valA] || 0;
          valB = order[valB] || 0;
        } else if (column === 'Estado') {
          const orderEstado = { 'Sin Llamar': 1, 'Llamado': 2, 'Respondido': 3 };
          valA = orderEstado[valA] || 0;
          valB = orderEstado[valB] || 0;
        } else {
          valA = String(valA).toLowerCase();
          valB = String(valB).toLowerCase();
        }
        if (valA < valB) return -1 * sortDirection;
        if (valA > valB) return 1 * sortDirection;
        return 0;
      });
      mostrarContactos(sortedData);
      document.querySelectorAll('.sortable').forEach(t => {
        t.innerHTML = t.innerHTML.replace(' ↑', '').replace(' ↓', '');
      });
      th.innerHTML += sortDirection === 1 ? ' ↑' : ' ↓';
    });
  });
  document.querySelector('#tabla-contactos tbody').addEventListener('click', function(event) {
    const btn = event.target.closest('button[data-toggle="detalle"]');
    if (!btn) return;
    event.preventDefault();
    const tbody = this;
    const idx = parseInt(btn.dataset.idx, 10);
    const filas = tbody.querySelectorAll('tr');
    const filaDetalle = filas[idx * 2 + 1];
    if (!filaDetalle) return;
    const estiloActual = window.getComputedStyle(filaDetalle).display;
    filas.forEach((tr, i) => {
      if (i % 2 === 1 && tr !== filaDetalle) {
        tr.style.display = 'none';
        const btnAnterior = filas[i - 1].querySelector('button[data-toggle="detalle"]');
        if (btnAnterior) {
          btnAnterior.classList.remove('abierto');
          btnAnterior.querySelector('span').textContent = '▼';
        }
      }
    });
    if (estiloActual === 'none') {
      filaDetalle.style.display = 'table-row';
      btn.classList.add('abierto');
      btn.querySelector('span').textContent = '▲';
    } else {
      filaDetalle.style.display = 'none';
      btn.classList.remove('abierto');
      btn.querySelector('span').textContent = '▼';
    }
  });
});