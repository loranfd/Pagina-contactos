document.addEventListener('DOMContentLoaded', () => {

  function mapearCampos(data) {
    const mapeo = {
      'origen-contacto': 'procedencia-contacto',
      'origen-otros-text': 'como-conocido-otros',
      'ubicacion': 'ubicacion-terreno',
      'cualidades': 'checkbox-374'
    };
  
    const resultado = {};
    for (const key in data) {
      if (mapeo[key]) {
        resultado[mapeo[key]] = data[key];
      } else {
        resultado[key] = data[key];
      }
    }
    return resultado;
  }
  
  const apiUrl = 'https://script.google.com/macros/s/AKfycbzhw3QMxMyVBuSzbabj8wPc5hm5X75AODXqz7Kn737rn46G670fl844EWLhy0G13bc/exec';
  let datosGuardados = null;
  
  // Elementos que quieres controlar
  const cualidadOtrosCheckbox = document.getElementById('cualidad-otros');
  const cualidadesOtrosContainer = document.getElementById('cualidades-otros-container');
  const origenSelect = document.getElementById('origen-contacto');
  const origenOtrosContainer = document.getElementById('origen-otros-container');
  const formCompletoContainer = document.getElementById('form-completo');
  const viviendaInteresadaContainer = document.getElementById('vivienda-interesada-container');
  const interesSelect = document.getElementById('interes');
  const interesOtrosContainer = document.getElementById('interes-otros-container');
  const terrenoSelect = document.getElementById('terreno');
  const ubicacionContainer = document.getElementById('ubicacion-container');
  
  // Mostrar / ocultar "Otros" cualidades
  cualidadOtrosCheckbox.addEventListener('change', () => {
    cualidadesOtrosContainer.style.display = cualidadOtrosCheckbox.checked ? 'block' : 'none';
    if (!cualidadOtrosCheckbox.checked) document.getElementById('cualidades-otros').value = '';
  });
  
  // Mostrar / ocultar "Otros" origen contacto
  origenSelect.addEventListener('change', () => {
    origenOtrosContainer.style.display = origenSelect.value === 'Otros' ? 'block' : 'none';
    if (origenSelect.value !== 'Otros') {
      document.getElementById('origen-otros-text').value = '';
    }
    // Aquí no ocultamos formulario, origen siempre visible
  });
  
  // Mostrar / ocultar "Otros" interes
  interesSelect.addEventListener('change', () => {
    if (interesSelect.value === 'Otros') {
      interesOtrosContainer.style.display = 'block';
    } else {
      interesOtrosContainer.style.display = 'none';
      document.getElementById('interes-otros').value = '';
    }
  
    if (interesSelect.value === 'Villas isla de Cortegada') {
      formCompletoContainer.style.display = 'none';
      viviendaInteresadaContainer.style.display = 'block';
    } else {
      formCompletoContainer.style.display = 'block';
      viviendaInteresadaContainer.style.display = 'none';
    }
  });
  
  // Mostrar / ocultar ubicación terreno
  terrenoSelect.addEventListener('change', () => {
    ubicacionContainer.style.display = terrenoSelect.value === 'No' ? 'none' : 'block';
    if (terrenoSelect.value === 'No') document.getElementById('ubicacion').value = '';
  });
  
  // Actualizar barra superior con nombre y fecha
  const updateNavBar = () => {
    document.getElementById('nav-nombre').textContent = `Nombre: ${document.getElementById('nombre').value || '-'}`;
    document.getElementById('nav-fecha').textContent = `Fecha: ${document.getElementById('fecha').value || '-'}`;
  };
  document.getElementById('nombre').addEventListener('input', updateNavBar);
  document.getElementById('fecha').addEventListener('input', updateNavBar);
  
  // Guardar datos evento
  document.getElementById('guardarDatos').addEventListener('click', async () => {
    const formData = new FormData(document.getElementById('form-ficha'));
    const dataToSend = {};
  
    for (let [key, value] of formData.entries()) {
      if (key === 'cualidades') {
        dataToSend[key] = dataToSend[key] ? dataToSend[key] + ', ' + value : value;
      } else if (key === 'origen-contacto') {
        dataToSend['origen-contacto'] = value;
        if (value === 'Otros') dataToSend['origen-otros-text'] = document.getElementById('origen-otros-text').value.trim();
      } else {
        dataToSend[key] = value;
      }
    }
  
    dataToSend['interes'] = document.getElementById('interes').value;
    if (dataToSend['interes'] === 'Otros') {
      dataToSend['interes-otros'] = document.getElementById('interes-otros').value.trim();
    }
	
	
	
  
    dataToSend['origen-contacto'] = dataToSend['origen-contacto'] || '—';
    dataToSend['vivienda-interesada'] = dataToSend['vivienda-interesada'] || '—';
    dataToSend['source'] = 'crearficha';
    dataToSend['ID'] = '';
  
    const dataMapeada = mapearCampos(dataToSend);
  
    console.log('Datos enviados al servidor:', dataMapeada);
  
    try {
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(dataMapeada)
      });
      const result = await resp.json();
      console.log('Respuesta del servidor:', result);
      if (result.status === 'success') {
        alert('Ficha creada correctamente');
        datosGuardados = dataToSend;
        document.getElementById('exportarWord').disabled = false;
        updateNavBar();
      } else {
        alert('Error al guardar: ' + (result.message || result));
      }
    } catch (err) {
      console.error('Error al enviar datos:', err);
      alert('Error al guardar ficha: ' + err.message);
    }
  });
  
 // Exportar a Word
document.getElementById('exportarWord').addEventListener('click', async () => {
  if (!datosGuardados) return alert('Primero guarda los datos.');
  if (!window.docx) return alert('Librería docx no cargada.');

  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType } = window.docx;

  const formatearFecha = fecha => {
    if (!fecha) return '-';
    const d = new Date(fecha);
    return isNaN(d) ? '-' : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  };

  const textoALista = texto => {
    if (!texto) return ['-'];
    return texto.split(',').map(i => i.trim()).filter(Boolean);
  };

  const camposFecha = ['Fecha', 'date-33', 'fecha-llamada', 'fecha-mail', 'fecha-reunion'];
  const camposLista = ['cualidades'];
  const camposMultilinea = [
    'coherencia-dormitorios', 'coherencia-presupuesto', 'descripcion-vivienda', 'estancia-adicional',
    'presupuesto-deseado', 'viabilidad', 'informacion-adicional', 'info-enviada', 'imprescindible', 'Notas'
  ];

  const crearFilasTabla = (label, key, otrosKey = null, valorFijo = null) => {
    const valorOriginal = valorFijo || datosGuardados[key] || '-';
    const valorOtros = otrosKey ? datosGuardados[otrosKey] || '' : '';
    const labelCell = new TableCell({
      children: [ new Paragraph({ children: [ new TextRun({ text: `${label}:`, bold: true }) ] }) ],
      width: { size: 30, type: WidthType.PERCENTAGE }
    });

    if (camposFecha.includes(key)) {
      return [ new TableRow({ children: [ labelCell, new TableCell({ children: [ new Paragraph(formatearFecha(valorOriginal)) ], width: { size: 70, type: WidthType.PERCENTAGE } }) ] }) ];
    }

    if (camposLista.includes(key)) {
      const items = textoALista(valorOriginal);
      const filas = [ new TableRow({ children: [ labelCell, new TableCell({ children: items.map(i => new Paragraph(`• ${i}`)), width: { size: 70, type: WidthType.PERCENTAGE } }) ] }) ];
      if (otrosKey && valorOtros && items.includes('Otros')) filas.push(new TableRow({ children: [ new TableCell({ children: [] }), new TableCell({ children: [ new Paragraph(`• ${valorOtros}`) ] }) ] }));
      return filas;
    }

    if (camposMultilinea.includes(key)) {
      const lines = valorOriginal.split('\n').filter(Boolean);
      return [ new TableRow({ children: [ labelCell, new TableCell({ children: lines.length ? lines.map(l => new Paragraph(l)) : [ new Paragraph('-') ] }) ] }) ];
    }

    return [ new TableRow({ children: [ labelCell, new TableCell({ children: [ new Paragraph(valorOriginal) ], width: { size: 70, type: WidthType.PERCENTAGE } }) ] }) ];
  };

  let secciones = [];

  if (datosGuardados['interes'] === 'Villas isla de Cortegada') {
    // Exportar solo campos visibles para "Villas isla de Cortegada"
    secciones = [
      {
        titulo: 'VILLAS ISLA DE CORTEGADA',
        campos: [
          ['Nombre/s', 'your-name'],
          ['Correo electrónico', 'your-email'],
          ['Teléfono', 'tel-686'],
          ['Procedencia del contacto', 'origen-contacto', 'origen-otros-text'],
          ['Vivienda interesada', 'vivienda-interesada'],
          ['Notas adicionales', 'Notas']
        ]
      }
    ];
  } else {
    // Exportar todas las secciones para otros tipos de interés
    secciones = [
      {
        titulo: 'DATOS VÍA WEB O VÍA MAIL',
        subtitulo: 'A medida de tus sueños',
        campos: [
          ['Nombre/s', 'your-name'],
          ['Correo electrónico', 'your-email'],
          ['Teléfono', 'tel-686'],
          ['¿Qué cualidades buscas en tu vivienda?', 'cualidades', 'cualidades-otros'],
        ]
      },
      {
        subtitulo: 'A medida de tus posibilidades',
        campos: [
          ['Dispones de terreno', 'terreno'],
          ['Ubicación del terreno', 'ubicacion-terreno'],
          ['Inversión estimada', 'number-419'],
          ['Plazo o fecha deseada', 'date-33'],
        ]
      },
      {
        subtitulo: 'A medida de tus necesidades',
        campos: [
          ['Número de plantas', 'number-420'],
          ['Superficie de la vivienda', 'number-421'],
          ['Número de dormitorios', 'number-422'],
          ['Número de baños', 'number-423'],
        ]
      },
      {
        subtitulo: 'Análisis inicial',
        campos: [
          ['Coherencia nº dormitorios y superficie', 'coherencia-dormitorios'],
          ['Coherencia superficie y presupuesto', 'coherencia-presupuesto'],
        ]
      },
      {
        titulo: 'LLAMADA 01',
        campos: [
          ['¿Cómo nos has conocido?', 'como-conocido', 'como-conocido-otros'],
          ['Descripción vivienda', 'descripcion-vivienda'],
          ['Distribución zona de día', 'distribucion-dia'],
          ['Garaje', 'garaje'],
          ['Piscina', 'piscina'],
          ['Estancia adicional', 'estancia-adicional'],
          ['Superficie de la parcela', 'superficie-parcela'],
          ['Edificabilidad', 'edificabilidad'],
          ['Ocupación', 'ocupacion'],
          ['Referencia catastral', 'referencia-catastral'],
          ['Presupuesto deseado', 'presupuesto-deseado'],
          ['Comentar viabilidad nº D - Superficie - €', 'viabilidad'],
          ['Información adicional', 'informacion-adicional'],
        ]
      },
      {
        titulo: 'MAIL 01',
        campos: [
          ['Detallar información enviada', 'info-enviada'],
        ]
      },
      {
        titulo: 'REUNIÓN ESTUDIOS PREVIOS',
        campos: [
          ['Imprescindible', 'imprescindible'],
        ]
      },
      {
        titulo: 'NOTAS',
        campos: [
          ['Notas adicionales', 'Notas']
        ]
      }
    ];
  }

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: 'CUESTIONARIO 2025',
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER
          }),
          ...secciones.flatMap(s => {
            const bloque = [];
            if (s.titulo) bloque.push(new Paragraph({ text: s.titulo, heading: HeadingLevel.HEADING_2 }));
            if (s.subtitulo) bloque.push(new Paragraph({ text: s.subtitulo, heading: HeadingLevel.HEADING_3 }));
            bloque.push(new Table({
              rows: s.campos.flatMap(([label, key, otrosKey, valorFijo]) =>
                crearFilasTabla(label, key, otrosKey, valorFijo)
              ),
              width: { size: 100, type: WidthType.PERCENTAGE }
            }));
            return bloque;
          })
        ]
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  const fecha = new Date();
  saveAs(blob, `cuestionario_${(datosGuardados['your-name'] || 'sin_nombre').replace(/\s+/g,'_')}_${fecha.getDate()}_${fecha.getMonth() + 1}_${fecha.getFullYear()}.docx`);
});

  
  updateNavBar();
  
});
