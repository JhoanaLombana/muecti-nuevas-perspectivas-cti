(() => {
  const questions = [
    ['cultura científica', '¿Qué dimensiones de la cultura científica conviene considerar?', 'Además de los conocimientos, conviene examinar las actitudes, las prácticas y la participación de las personas en asuntos relacionados con la ciencia.', 'Solamente el número de publicaciones científicas.', 'Únicamente la memorización de términos técnicos.'],
    ['déficit', '¿Qué supuesto caracteriza al modelo de déficit cognitivo?', 'Explica la distancia entre ciencia y ciudadanía principalmente por la falta de conocimientos científicos del público.', 'Considera que todo conocimiento ciudadano sustituye a la investigación.', 'Afirma que la comunicación científica es innecesaria.'],
    ['ciudadan', '¿Qué implica considerar la cultura ciudadana de los científicos?', 'Examinar la relación de los científicos con la sociedad, sus responsabilidades y su participación como ciudadanos.', 'Excluir a los científicos de los debates públicos.', 'Reducir la ciudadanía al dominio de términos científicos.'],
    ['participación', '¿Qué relación plantea la participación formativa?', 'La participación puede generar aprendizaje científico, y el conocimiento adquirido puede favorecer nuevas formas de participación.', 'El aprendizaje solo puede ocurrir antes de participar.', 'La participación impide adquirir conocimientos científicos.'],
    ['pacientes', '¿Qué aportan las asociaciones de pacientes a la investigación?', 'Pueden movilizar conocimientos de la experiencia, definir problemas y colaborar en la orientación de la investigación.', 'Su función se limita siempre a recibir resultados.', 'Garantizan por sí solas la validez de cualquier tratamiento.'],
    ['innovación', '¿Por qué estudiar la historia del concepto de innovación?', 'Permite comprender cómo han cambiado sus significados y valoraciones, y examinar críticamente su uso actual.', 'Porque su significado siempre ha sido idéntico.', 'Porque toda innovación produce necesariamente un beneficio social.'],
    ['instituciones', '¿Qué diferencia a las organizaciones de las instituciones en un sistema de innovación?', 'Las organizaciones son actores como empresas y universidades. Las instituciones comprenden reglas, normas y hábitos que orientan sus relaciones.', 'Son siempre términos equivalentes.', 'Las instituciones son exclusivamente edificios públicos.'],
    ['política', '¿Qué debe examinarse al analizar una política científica?', 'Sus objetivos, actores, instrumentos y criterios de evaluación, junto con el contexto en que se aplica.', 'Solamente el número de investigadores.', 'Únicamente el presupuesto, con independencia de los objetivos.'],
    ['Harvey Brooks', '¿Qué diferencia la política para la ciencia de la ciencia para la política y cómo se articula el policy mix?', 'La política para la ciencia organiza y financia la investigación, mientras la ciencia para la política aporta evidencia para decisiones públicas; el policy mix busca que los distintos instrumentos interactúen con coherencia.', 'Ambas se reducen a otorgar incentivos fiscales sin coordinación institucional.', 'La evaluación científica solo debe usar métricas cuantitativas de publicaciones.']
  ];

  const activityBase = './Conversatorio_MECTI_sincronizado';

  function prepareUnit(record, expectedNumber, isActivity = false) {
    if (record.numero !== expectedNumber || typeof record.id !== 'string' || !record.id.match(/^[a-z-]+$/) ||
        !Number.isInteger(record.pages) || record.pages < 1 ||
        !Array.isArray(record.segments) || !record.segments.length) throw new Error('Lectura del módulo 4 incompleta');
    let end = 0;
    const parrafos = record.segments.map((segment, indice) => {
      if (typeof segment.text !== 'string' || !segment.text.trim() ||
          !Number.isInteger(segment.page) || segment.page < 1 || segment.page > record.pages ||
          !Number.isFinite(segment.start) || !Number.isFinite(segment.end) ||
          Math.abs(segment.start - end) > .002 || segment.end <= segment.start) throw new Error('Mapa de audio del módulo 4 inválido');
      end = segment.end;
      const marks = segment.wordStartsMs;
      if (marks && (marks.length !== palabrasLectura(segment.text).length ||
          marks.some((time, i) => !Number.isInteger(time) || time < (marks[i - 1] ?? 0) || time >= (segment.end - segment.start) * 1000))) throw new Error('Marcas de palabras inválidas');
      return { id: 'hcm_' + record.numero + '_' + indice, indice, texto: segment.text,
        seccion: 'Página ' + segment.page, pagina_inicio: segment.page, pagina_fin: segment.page,
        inicio_s: segment.start, fin_s: segment.end, marcas_palabras_ms: marks,
        precision_tiempo: 'generado_por_segmento', nota_precision: 'Inicio medido en el audio generado para este fragmento.' };
    });
    return { numero: record.numero, modulo: 4, actividad: isActivity,
      etiqueta: isActivity ? 'Actividad del módulo' : 'Unidad ' + record.unit,
      titulo_corto: record.title, nombre_base: 'M04-U0' + record.unit + '-' + record.id,
      asignatura: 'Herramientas conceptuales y metodológicas', modulo_privado: false,
      archivo_mp3: isActivity ? activityBase + '.mp3' : './modulo4/' + record.id + '.mp3',
      archivo_pdf: isActivity ? activityBase + '.pdf' : './modulo4/fuentes/' + record.id + '.pdf',
      archivo_guion: isActivity ? activityBase + '.txt' : './modulo4/' + record.id + '.txt',
      duracion_estimada_s: end,
      total_paginas_pdf: record.pages, total_palabras: parrafos.reduce((total, p) => total + palabrasLectura(p.texto).length, 0),
      tamano_mb: record.tamano_mb, puntos_verificados_audio: [], parrafos,
      secciones: parrafos.filter((p, i) => i === 0 || p.pagina_inicio !== parrafos[i - 1].pagina_inicio)
        .map(p => ({ titulo: p.seccion, pagina: p.pagina_inicio, parrafo_idx: p.indice,
          tiempo_fmt: formatearSegundos(p.inicio_s), precision_tiempo: p.precision_tiempo }))
    };
  }

  function prepare(record, index) {
    const expectedNum = index < 8 ? index + 12 : index + 13;
    const unidad = prepareUnit(record, expectedNum);
    const { parrafos } = unidad;
    const [anchor, pregunta, respuesta, ...distractores] = questions[index];
    const p = parrafos.find(p => p.texto.toLowerCase().includes(anchor)) || parrafos[0];
    const id = 'hcm_' + record.numero + '_repaso';
    const pistas = respuesta.toLowerCase().match(/[\p{L}]{6,}/gu) || [];
    const oral = { id, pregunta, pagina: p.pagina_inicio, paginas_ref: p.seccion, seccion: 'Unidad ' + record.unit,
      respuesta_modelo: respuesta, ideas_rubrica: [{ id: id + '_idea', titulo: 'Idea central', detalle: respuesta, pagina: p.pagina_inicio, pistas }] };
    const cap = { id: id + '_cap', unidadNum: record.numero, titulo: pregunta, pregunta_caminata: pregunta,
      descripcion: p.texto, pagina: p.pagina_inicio, seccion: p.seccion, parrafoIdx: p.indice,
      inicio_s: p.inicio_s, fin_s: p.fin_s, precision_tiempo: p.precision_tiempo, origen: 'Repaso de Herramientas conceptuales y metodológicas' };
    unidad.evaluacion = { orales: [oral], test: [{ pregunta, opciones: [respuesta, ...distractores], correcta: 0, pagina: p.pagina_inicio, explicacion: respuesta }] };
    return { unidad, cap, oral, concepto: { id, unidad: record.numero, titulo: pregunta, paginas: p.seccion,
      pagina_principal: p.pagina_inicio, terminos_clave: pistas, sintesis_elaborada: respuesta } };
  }

  window.lecturasConceptualesListas = (async () => {
    const status = document.getElementById('estado-hcm');
    try {
      const response = await fetch('./modulo4/lecturas.json');
      if (!response.ok) throw new Error('No se pudo obtener el módulo 4');
      const pack = await response.json();
      if (pack.format !== 'muecti-hcm-v1' || !Array.isArray(pack.readings) || pack.readings.length !== 9) throw new Error('Módulo 4 incompleto');
      const prepared = pack.readings.map(prepare);
      for (const { unidad, cap, oral, concepto } of prepared) {
        DATA.unidades.push(unidad);
        DATA.capsulas_base.push(cap);
        DATA.base_conocimiento_profesor.push(concepto);
        registrarEnCalendarioRepasos({ ...cap, descripcion: oral.respuesta_modelo });
      }
      try {
        const activityResponse = await fetch(activityBase + '.json');
        if (!activityResponse.ok) throw new Error('No se pudo obtener el conversatorio');
        const activity = await activityResponse.json();
        if (activity.format !== 'muecti-hcm-actividad-v1' || activity.id !== 'conversatorio') {
          throw new Error('Datos del conversatorio inválidos');
        }
        DATA.unidades.push(prepareUnit(activity, 20, true));
        status.hidden = true;
      } catch (error) {
        console.error('Conversatorio del Módulo 4', error);
        status.textContent = 'No se pudo cargar el conversatorio. Recarga la página para volver a intentarlo.';
      }
    } catch (error) {
      console.error('Módulo 4', error);
      status.textContent = 'No se pudieron cargar las lecturas del Módulo 4. Recarga la página para volver a intentarlo.';
    }
  })();
})();