'use strict';
/* Idiomas del taller: español (original) e inglés.
   El idioma se elige en Ajustes; la primera vez se toma el de la computadora.
   tr(texto) traduce un texto en español; translateDom(nodo) traduce la interfaz ya armada. */
const LANG = localStorage.getItem('taller.lang') || ((navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en');
document.documentElement.lang = LANG;

const EN = {
  // límites, calendario y logros
  '¡online!': 'online!', '¡pfff!': 'pfff!', 'Compuerta del cohete (deploy)': 'Rocket hatch (deploy)', 'desde el chat': 'from the chat',
  'Git en la PC': 'Git on the PC', 'Commits, ramas, merges y pull requests': 'Commits, branches, merges and pull requests',
  'El chat de Claude está usando tu compu': 'The Claude chat is using your computer', 'El chat de Claude empezó a usar tu compu': 'The Claude chat started using your computer', 'El chat de Claude guardó un archivo en tu compu': 'The Claude chat saved a file on your computer', 'El chat de Claude guardó': 'The Claude chat saved', 'archivos en tu compu': 'files on your computer', '¡guardado!': 'saved!', 'El chat guardó un archivo en tu compu': 'The chat saved a file on your computer', 'El chat guardó': 'The chat saved',
  'Del chat y los límites:': 'Chat and limits:', ' con la extensión de Chrome, del chat de claude.ai ve solo si Claude está pensando, escribiendo o terminó. El % usado de tus límites llega por la extensión o por la barra de estado de Claude Code.': ' with the Chrome extension, from the claude.ai chat it only sees whether Claude is thinking, writing or done. The % used of your limits comes from the extension or from Claude Code\'s status line.',
  'desde el chat': 'from the chat', 'Leyendo tu mensaje en el chat': 'Reading your chat message', 'Respondiendo en el chat de Claude': 'Replying in the Claude chat', 'El chat de Claude avisó que llegaste al límite': 'The Claude chat says you hit the limit',
  '5 horas': '5-hour', '7 días': '7 days', 'API (pago por uso)': 'API (pay as you go)', 'Abriste el taller por primera vez.': 'You opened the workshop for the first time.', 'Abrió un pull request.': 'Opened a pull request.', 'Al filo': 'On the edge', 'Ave fénix': 'Phoenix', 'Bienvenido al taller': 'Welcome to the workshop', 'Buen administrador': 'Good manager', 'Búho': 'Night owl', 'Cero drama': 'Zero drama', 'Cien cambios guardados: esto ya es un oficio.': 'A hundred changes saved: this is a craft now.', 'Cinco días de trabajo en una semana sin llegar nunca al tope.': 'Five working days in one week without ever hitting the limit.', 'Claude guardó su primer cambio con git.': 'Claude saved its first change with git.', 'Clic para ver todos': 'Click to see them all', 'Constancia': 'Consistency', 'Costo estimado': 'Estimated cost', 'Del rojo al verde': 'From red to green', 'Despegó el cohete: algo salió a producción.': 'Liftoff: something shipped to production.', 'Diez cambios guardados.': 'Ten changes saved.', 'Dos charlas de Claude Code trabajando al mismo tiempo.': 'Two Claude Code chats working at the same time.', 'Dos frentes': 'Two fronts', 'Equipo': 'Team', 'Es el % de toda tu cuenta: incluye el chat de Claude.': 'It\'s your whole account\'s %: it includes the Claude chat.', 'Esperando que se renueve el': 'Waiting for the reset of the', 'Hasta la última gota': 'To the last drop', 'Hoy': 'Today', 'Hábito de acero': 'Iron habit', 'Jefe de cuadrilla': 'Crew boss', 'Lanzó 50 subagentes.': 'Launched 50 subagents.', 'Leyenda del commit': 'Commit legend', 'Leyó una skill y la aprendió.': 'Read a skill and learned it.', 'Llegaste al límite de 5 horas.': 'You hit the 5-hour limit.', 'Llegaste al límite semanal.': 'You hit the weekly limit.', 'Llegó al': 'Hit the', 'Los tests fallaron y, en el mismo turno, terminaron pasando.': 'The tests failed and, in the same turn, ended up passing.', 'Los tests pasaron 25 veces.': 'The tests passed 25 times.', 'Los tests pasaron por primera vez.': 'The tests passed for the first time.', 'Límites': 'Limits', 'Madrugador': 'Early bird', 'Mandó cambios al repositorio remoto.': 'Pushed changes to the remote repository.', 'Maratón': 'Marathon', 'Mil commits.': 'A thousand commits.', 'Ni el finde': 'Not even the weekend', 'No sé / automático': 'Not sure / automatic', 'Oficio': 'Craft', 'Para los límites y el calendario de la pared': 'For the limits and the wall calendar', 'Para ver el % exacto de tus límites: Ajustes → Conectar (suma la barra de estado de Claude Code).': 'To see the exact % of your limits: Settings → Connect (adds Claude Code\'s status line).', 'Plan': 'Plan', 'Primeros pasos': 'First steps', 'Puntual': 'Punctual', 'Queda poco del': 'Running low on the', 'Se renovó el ': 'Reset: the ', 'Se renovó el límite: listo para seguir': 'The limit reset: ready to keep going', 'Secreto': 'Secret', 'Seguí trabajando para descubrirlo.': 'Keep working to discover it.', 'Semana a fondo': 'Full-throttle week', 'Semana completa': 'Full week', 'Semanal': 'Weekly', 'Siesta reparadora': 'Power nap', 'Siete días seguidos.': 'Seven days in a row.', 'Sonó el despertador y el gato volvió a trabajar.': 'The alarm rang and the cat went back to work.', 'Todo verde': 'All green', 'Topes en estos 7 días': 'Limits hit in these 7 days', 'Trabajando de madrugada, entre la 1 y las 5.': 'Working in the small hours, between 1 and 5 am.', 'Trabajando entre las 5 y las 7 de la mañana.': 'Working between 5 and 7 in the morning.', 'Trabajaste el sábado y el domingo del mismo fin de semana.': 'You worked Saturday and Sunday of the same weekend.', 'Trabajo en equipo': 'Teamwork', 'Treinta días seguidos.': 'Thirty days in a row.', 'Tres al hilo': 'Three in a row', 'Tres días seguidos usando Claude Code.': 'Three days in a row using Claude Code.', 'Tres errores en un mismo turno, y aun así lo terminó.': 'Three errors in one turn, and it still finished.', 'Tres mini gatos ayudando a la vez.': 'Three mini cats helping at once.', 'Tu plan': 'Your plan', 'Tu semana con Claude Code': 'Your week with Claude Code', 'Tus logros': 'Your achievements', 'Un turno de más de 10 minutos seguidos.': 'A turn over 10 minutes long.', 'Un turno de más de 5 minutos sin un solo error.': 'A turn over 5 minutes without a single error.', 'Una hora de trabajo sin parar (se le notan las ojeras).': 'An hour of nonstop work (the eye bags show).', 'Una hora seguida': 'An hour straight', 'Usaste el': 'You\'ve used', 'Usaste el 95 % del límite de 5 horas sin pasarte.': 'You used 95% of the 5-hour limit without going over.', 'Vas por el': 'You\'re at', 'Volviste a trabajar a menos de 10 minutos de que se renovara el límite.': 'You got back to work less than 10 minutes after the limit reset.', 'Vuelve a las': 'Back at', 'de': 'of', 'del': 'of the', 'en': 'in', 'hoy': 'today', 'mensajes': 'messages', 'se renueva': 'resets', 'se renueva a las': 'resets at', 'sin nafta… zzz': 'out of gas… zzz', 'usaste el': 'you\'ve used', 'vuelve a las': 'back at', '¡a laburar!': 'back to work!', '¡queda': 'only', 'Últimos 7 días': 'Last 7 days', 'límite de 5 horas': '5-hour limit', 'límite semanal': 'weekly limit', 'Sumar el % del límite': 'Add the limit %',
  // estados
  'En espera / Listo para actuar': 'Idle / Ready to go', 'Programando en PC': 'Coding at the PC', 'Planificando en pizarra': 'Planning at the whiteboard',
  'Ajustando en banco técnico': 'Tinkering at the workbench', 'Recargando café': 'Refilling coffee', 'Pensando': 'Thinking',
  'Esperando tu permiso': 'Waiting for your OK', 'Algo falló': 'Something failed', '¡Listo!': 'Done!',
  'Durmiendo la siesta': 'Taking a nap', 'Ronroneando': 'Purring', 'Bostezo y estirón': 'Yawn and stretch',
  // estaciones
  'Centro': 'Center', 'En espera, listo para actuar': 'Idle, ready to act', 'Escritorio': 'Desk', 'Código, lectura y documentación': 'Code, reading and docs',
  'Pizarra y corcho': 'Whiteboard and corkboard', 'Planificar, priorizar, ordenar ideas': 'Plan, prioritize, sort ideas', 'Banco técnico': 'Workbench',
  'Pruebas, comandos y armado': 'Tests, commands and building', 'Cafetera': 'Coffee maker', 'Recargar café (memoria de trabajo)': 'Refill coffee (working memory)',
  // estados de plugins
  'En reposo': 'Idle', 'Trabajando': 'Working', 'Conectado': 'Connected', 'Error': 'Error', 'Sin conexión': 'Offline',
  'Navegador · Playwright': 'Browser · Playwright', 'CI · Tareas programadas': 'CI · Scheduled tasks', 'Vercel · Netlify (deploy)': 'Vercel · Netlify (deploy)',
  'Stripe (pagos)': 'Stripe (payments)', 'npm · pip (paquetes)': 'npm · pip (packages)', 'Spotify · música': 'Spotify · music', 'Imágenes (generar)': 'Images (generate)',
  // objetos
  'Cohete de deploy': 'Deploy rocket', 'Antena de búsqueda web': 'Web search antenna', 'Semáforo de permisos': 'Permission traffic light', 'Calendario': 'Calendar',
  'Reloj (CI · tareas programadas)': 'Clock (CI · scheduled tasks)', 'Radio (música)': 'Radio (music)', 'Caja registradora (pagos)': 'Cash register (payments)',
  'Contenedores (Docker)': 'Containers (Docker)', 'Paquetes (npm · pip)': 'Packages (npm · pip)', 'Libros de skills': 'Skill books', 'Cajón de memoria': 'Memory drawer',
  'Caja de archivos (Drive)': 'File box (Drive)', 'Impresora de fotos (imágenes generadas)': 'Photo printer (generated images)', 'Hacele una caricia': 'Give it a pet',
  // detalles de estado
  'Leyendo y buscando en el código': 'Reading and searching the code', 'Editando archivos': 'Editing files', 'Corriendo comandos': 'Running commands',
  'Armando la lista de tareas': 'Making the task list', 'Tiene una pregunta para vos': 'Has a question for you', 'Lanzó un subagente': 'Launched a subagent',
  'Sesión nueva': 'New session', 'Leyendo tu pedido': 'Reading your request', 'Necesita tu OK': 'Needs your OK', 'Esperando tu respuesta': 'Waiting for your reply',
  'Compactando la memoria: café nuevo': 'Compacting memory: fresh coffee', 'Terminó su turno': 'Finished its turn', 'Zzz… despertalo con un clic o con trabajo': 'Zzz… wake it with a click or some work',
  'Zzz…': 'Zzz…', 'Corriendo los tests': 'Running the tests', 'Leyendo un archivo enorme': 'Reading a huge file', 'Publicando': 'Deploying', 'Leyendo un skill': 'Reading a skill',
  'Guardando un recuerdo': 'Saving a memory', 'Generando una imagen': 'Generating an image', 'Retocando la imagen': 'Touching up the image', 'No salió la imagen': 'The image failed',
  'Se terminó el café: recargando': 'Out of coffee: refilling', '¡Festejo!': 'Party!', '¡PR mergeado!': 'PR merged!', '¡Mergeado!': 'Merged!', 'Armando el plan': 'Making the plan',
  'Buscando dónde vive el login': 'Finding where the login lives', 'Leyendo auth.ts': 'Reading auth.ts', 'Editando auth.ts': 'Editing auth.ts', 'Arreglando el test': 'Fixing the test',
  'Tests en verde': 'Tests are green', '2 tests fallaron': '2 tests failed', 'Preparando el PR': 'Preparing the PR', '¿Abro el PR?': 'Shall I open the PR?', 'Revisar tests': 'Review tests',
  'Recargando': 'Refilling', 'Subagente': 'Subagent', ' · Subagentes trabajando: ': ' · Subagents working: ', ' en cola)': ' queued)',
  // historial
  'Arrancó una sesión': 'A session started', 'Recibió tu pedido': 'Got your request', 'Pidió permiso': 'Asked for permission', 'Compactó la conversación': 'Compacted the conversation',
  'Hizo un commit': 'Made a commit', 'Los tests pasaron': 'Tests passed', 'Los tests fallaron: salió humo del banco': 'Tests failed: smoke from the bench',
  'Conectó los hooks de Claude Code': 'Connected the Claude Code hooks', 'Sacó los hooks de Claude Code': 'Removed the Claude Code hooks',
  // onomatopeyas
  'tac': 'tap', 'tac tac': 'tap tap', 'clac': 'clack', 'tiki tiki': 'tikka tikka', 'clic': 'click', 'clic clic': 'click click', 'ajá': 'aha', '¡ajá!': 'aha!', '¡te vi!': 'gotcha!',
  '¡ahí!': 'there!', '¡eso!': 'that one!', 'zas': 'zap', 'fiuu': 'fwoosh', '¡pim!': 'ping!', 'ñic': 'creak', 'ric ric': 'crk crk', 'cric': 'crick', 'ojo…': 'look…',
  'pip': 'beep', 'bip': 'beep', 'bip bip': 'beep beep', 'lam lam': 'lick lick', 'tic tic tic': 'tick tick tick', 'wiii': 'wheee', '¡grr!': 'grr!', '¡ups!': 'oops!',
  '¿puedo?': 'may I?', '¡eh!': 'hey!', '¿dale?': 'ok?', '¡listo!': 'done!', '¡ya está!': 'all set!', '¡joya!': 'sweet!', 'glu glu': 'glug glug', 'mmm café': 'mmm coffee',
  '¡aaauh!': 'yaaawn!', '¡toc!': 'tok!', '¡pum!': 'bonk!', '¡commit!': 'commit!', '¡uff!': 'phew!', '¡uff, enorme!': 'phew, huge!', '¡nuevo!': 'new!', '¡pasan!': 'passing!',
  '¡instalado!': 'installed!', '¡quedó linda!': 'looks great!', '¡fsss!': 'fsss!', 'ñam': 'nom', 'tic': 'tick', 'tac tac tac': 'tap tap tap',
  // barra, compañero y avisos
  'Ajustes': 'Settings', 'Taller': 'Workshop', 'Cerrar (Esc)': 'Close (Esc)', 'Modo compañero': 'Companion mode', 'Volver al taller': 'Back to the workshop',
  'Ventanita siempre arriba, la movés y agrandás a gusto': 'Little always-on-top window, move and resize it freely',
  'Ventanita siempre arriba: movela y cambiale el tamaño como quieras': 'Always-on-top window: move it and resize it however you like',
  'Sonido': 'Sound', 'Sonido: prendido': 'Sound: on', 'Sonido: apagado': 'Sound: off', 'Café: cuánto contexto le queda a la sesión': 'Coffee: how much context the session has left',
  'Gato': 'Cat', 'Conexión': 'Connection', 'Historial': 'History', 'Simular / Debug': 'Simulate / Debug', 'Arrastrá para agrandar o achicar': 'Drag to resize',
  'Conectado a Claude Code': 'Connected to Claude Code', 'Sin conexión en vivo': 'No live connection',
  'El gato no lee tus conversaciones.': 'The cat doesn’t read your conversations.', 'Más info': 'More info', 'Entendido': 'Got it',
  'Solo ve las acciones de Claude Code (qué herramienta usa y si salió bien) y todo queda en tu computadora.': 'It only sees Claude Code’s actions (which tool it uses and whether it worked) and everything stays on your computer.',
  'Podés': 'You can', 'minimizar': 'minimize', 'Traer el taller acá': 'Bring the workshop back here',
  // menú: gato
  'Identidad': 'Identity', 'Nombre': 'Name', 'Aparece al pasarle el mouse': 'Shows on hover', 'Aspecto': 'Look', 'Pelaje': 'Fur', 'Ojos': 'Eyes', 'Collar': 'Collar',
  'Carácter': 'Personality', 'Onomatopeyas': 'Sound words', '“tac tac”, “bzzt”, “¡ajá!”…': '“tap tap”, “bzzt”, “aha!”…', 'Chispitas y estrellitas': 'Sparkles and stars',
  'Siesta': 'Nap', 'Si no pasa nada por un rato': 'When nothing happens for a while', 'A los 30 s sin trabajo': 'After 30 s idle', 'Al minuto y algo': 'After a minute or so',
  'A los 3 minutos': 'After 3 minutes', 'A los 10 minutos': 'After 10 minutes', 'Nunca': 'Never', 'Idioma': 'Language',
  'Negro noche': 'Night black', 'Carbón': 'Charcoal', 'Azul medianoche': 'Midnight blue', 'Gris humo': 'Smoke grey', 'Canela': 'Cinnamon',
  'Lima': 'Lime', 'Ámbar': 'Amber', 'Celeste': 'Sky blue', 'Violeta': 'Violet', 'Rosa': 'Pink', 'Naranja': 'Orange',
  'Cuero': 'Leather', 'Rojo': 'Red', 'Azul': 'Blue', 'Verde': 'Green', 'Fucsia': 'Fuchsia', 'Dorado': 'Gold', 'Negro': 'Black',
  // menú: taller
  'Ambiente': 'Ambience', 'Luz': 'Light', 'Según la hora real': 'Real time of day', 'Mañana': 'Morning', 'Mediodía': 'Noon', 'Atardecer': 'Sunset', 'Noche': 'Night',
  'Hyper-foco': 'Hyper-focus', 'Trabaja y rueda más rápido': 'Works and rolls faster', 'Plugins en el estante': 'Plugins on the shelf', '(los que no uses, ocultalos)': '(hide the ones you don’t use)',
  // menú: sonido
  'General': 'General', 'Volumen': 'Volume', 'Qué suena': 'What makes sound', 'Ruiditos de trabajo': 'Work noises', 'Teclas, soldador, papel, café': 'Keys, soldering iron, paper, coffee',
  'Avisos': 'Alerts', 'Terminó, pide permiso, error (marimba suave)': 'Done, asks permission, error (soft marimba)', 'Ruedas de la silla': 'Chair wheels',
  'Todo se sintetiza en el momento, bajito y sin pitidos.': 'Everything is synthesized live, quiet and beep-free.',
  // menú: conexión
  'Conectar en 1 clic': 'Connect in 1 click', 'Desconectar': 'Disconnect', 'Contexto máximo': 'Max context', 'Define cuándo se vacía la taza': 'Sets when the mug runs empty',
  'Automático': 'Automatic', '200 mil tokens': '200k tokens', '1 millón de tokens': '1 million tokens', 'Arranque automático': 'Auto start',
  'Levantar el taller solo': 'Start the workshop automatically', 'Al abrir una sesión de Claude Code': 'When a Claude Code session starts',
  'Abrir la ventanita': 'Open the little window', 'Además del servidor': 'Besides the server', 'Privacidad': 'Privacy', 'Todo': 'Everything',
  'Volver todo a lo de fábrica': 'Reset everything to defaults', 'Qué ve:': 'What it sees:', 'Qué no ve:': 'What it doesn’t see:', 'Dónde queda:': 'Where it stays:', 'De dónde lo saca:': 'Where it comes from:',
  'solo las acciones de Claude Code: qué herramienta usa (leer, editar, correr un comando, lanzar un subagente…), el nombre del archivo o el comando abreviado, si salió bien o mal, los avisos de permiso y cuánto contexto lleva la sesión.':
    'only Claude Code’s actions: which tool it uses (read, edit, run a command, launch a subagent…), the file name or a shortened command, whether it worked, permission prompts and how much context the session has used.',
  'el texto de tus mensajes, las respuestas de Claude ni el contenido de tus archivos.': 'the text of your messages, Claude’s replies or the contents of your files.',
  'en tu computadora. Pasa por un servidor local (127.0.0.1) que nadie más puede ver; nada sale a internet ni se guarda en disco: el historial se borra al cerrar el taller.':
    'on your computer. It goes through a local server (127.0.0.1) nobody else can see; nothing goes to the internet or gets saved to disk: the history is cleared when the workshop closes.',
  'de los hooks de Claude Code o, si no están, de los registros de sesión de tu PC, de los que toma solo esos datos.':
    'from Claude Code hooks or, if they aren’t installed, from your PC’s session logs, taking only that data.',
  'Conectado con hooks: ve todo en vivo': 'Connected with hooks: sees everything live', 'Hooks instalados: esperando actividad de Claude Code': 'Hooks installed: waiting for Claude Code activity',
  'Leyendo tus sesiones de Claude Code': 'Reading your Claude Code sessions', 'El servidor del taller no responde': 'The workshop server isn’t responding',
  'Abrí el taller con abrir-taller.cmd (o con python server.py) y volvé a esta pestaña.': 'Open the workshop with abrir-taller.cmd (or python server.py) and come back to this tab.',
  'Ve cuando piensa, edita, corre comandos, lanza subagentes, pide permiso, falla o termina, en todas tus sesiones.': 'It sees when Claude thinks, edits, runs commands, launches subagents, asks permission, fails or finishes, in all your sessions.',
  'Sin hooks, el taller lee solo los registros locales (~/.claude/projects): ve pedidos, herramientas, errores y fin de turno. Para ver también cuándo pide permiso, conectalo en 1 clic: agrega los hooks a ~/.claude/settings.json (guarda una copia antes).':
    'Without hooks, the workshop reads the local logs (~/.claude/projects) on its own: it sees requests, tools, errors and end of turn. To also see permission prompts, connect it in 1 click: it adds the hooks to ~/.claude/settings.json (saving a backup first).',
  'Para cambiar esto hace falta el servidor del taller (o editá config.json).': 'Changing this needs the workshop server (or edit config.json).',
  // menú: debug
  'Modo de prueba del prototipo. En el uso normal todo pasa solo, según lo que hace Claude Code.': 'Prototype test mode. In normal use everything happens on its own, following what Claude Code does.',
  'Estación': 'Station', 'Eventos': 'Events', 'Pide permiso': 'Asks permission', 'Listo': 'Done', 'Bostezo': 'Yawn', 'Reacciones': 'Reactions', 'Festejo': 'Celebrate',
  'Tests fallan': 'Tests fail', 'Tests pasan': 'Tests pass', 'Generar imagen': 'Generate image', 'Archivo enorme': 'Huge file', 'Memoria': 'Memory', 'Trabajo': 'Work',
  'Lanzar subagente': 'Launch subagent', 'Demo automática': 'Auto demo', 'Café': 'Coffee', 'Recargar': 'Refill', '(clic para cambiar el estado)': '(click to change state)',
  'Historial de lo que hizo': 'History of what it did', 'Más': 'More', 'Escribiendo la respuesta': 'Writing the reply', 'Abrir con Windows': 'Open with Windows', 'Se abre solo al prender la compu': 'Opens by itself when you turn on the PC', 'Abrí la app del taller y volvé a esta pestaña.': 'Open the taller app and come back to this tab.', 'Le diste el OK: sigue': 'You said OK: back to work', '¡impreso!': 'printed!', 'Nuevo logro: ': 'New achievement: ', 'Logros': 'Achievements', 'Primer commit': 'First commit', '10 commits': '10 commits', '100 commits': '100 commits', 'Primer push': 'First push', 'Primer pull request': 'First pull request', 'Primer deploy': 'First deploy', 'Tests en verde': 'Tests passing', 'Primera skill aprendida': 'First skill learned', 'Maratón: un turno de más de 10 minutos': 'Marathon: a turn over 10 minutes', 'Una hora seguida trabajando': 'An hour of non-stop work', 'Trabajando de madrugada': 'Working in the small hours', 'Lleva más de una hora trabajando: ya se le notan las ojeras': 'Over an hour of work: the eye bags are showing', 'uaaah…': 'yaaawn…', '¡¡LO LOGRAMOS!!': 'WE DID IT!!', 'Gran festejo: terminó un turno de ': 'Big celebration: finished a turn of ', 'Mesa de estudio': 'Study desk', 'Donde aprende las skills': 'Where it learns skills', 'Estudiando una skill': 'Studying a skill', 'Aprendiendo una skill': 'Learning a skill', '¡aprendido!': 'learned!', '¡hola!': 'hi!', 'Mesa de Git': 'Git desk', 'Commits, ramas y pull requests': 'Commits, branches and pull requests', 'Guardando cambios en Git': 'Saving changes in Git', '¡push!': 'push!', '¡PR!': 'PR!', '¡chau!': 'bye!', 'Llegó otra charla: apareció un segundo gato': 'Another chat started: a second cat showed up', 'mmm…': 'hmm…', 'interesante': 'interesting', 'anotado': 'noted', '¡ah, mirá!': 'oh, look!',
  'Rust desde cero': 'Rust from scratch', 'Patrones de diseño': 'Design patterns', 'Algoritmos con gatitos': 'Algorithms with kittens', 'El arte de los tests': 'The art of testing',
  'SQL para curiosos': 'SQL for the curious', 'Historia de Unix': 'A history of Unix', 'Física de los ovillos': 'Yarn ball physics', 'Tipografía para nerds': 'Typography for nerds', 'Ajustes del taller': 'Workshop settings',
};
// frases con partes variables
const EN_RX = [
  [/^Generando una imagen: (.*)$/, 'Generating an image: $1'], [/^Aprendiendo la skill (.*)$/, 'Learning the skill $1'], [/^Estudiando: (.*)$/, (m, x) => 'Studying: ' + tr(x)], [/^(.*) falló$/, '$1 failed'], [/^Corriendo (.*)$/, 'Running $1'],
  [/^Terminó \((\d+) s de trabajo\)$/, 'Finished ($1 s of work)'], [/^falló (.*)$/, 'failed $1'], [/^lanzó un subagente: (.*)$/, 'launched a subagent: $1'],
  [/^generó una imagen ?(.*)$/, 'generated an image $1'], [/^leyó (.*)$/, 'read $1'], [/^buscó en la web (.*)$/, 'searched the web $1'], [/^buscó archivos (.*)$/, 'searched files $1'],
  [/^buscó (.*)$/, 'searched $1'], [/^editó (.*)$/, 'edited $1'], [/^escribió (.*)$/, 'wrote $1'], [/^corrió (.*)$/, 'ran $1'], [/^leyó una página (.*)$/, 'read a page $1'],
  [/^abrió el skill (.*)$/, 'opened the skill $1'], [/^te hizo una pregunta(.*)$/, 'asked you a question$1'], [/^No se pudo: (.*)$/, 'Couldn’t: $1'],
  [/^Taller de (.*)$/, '$1’s workshop'], [/^(.*) está en la ventanita flotante$/, '$1 is in the floating window'],
];
function tr(s) {
  if (LANG === 'es' || typeof s !== 'string' || !s) return s;
  if (EN[s] !== undefined) return EN[s];
  const t = s.trim();
  if (t !== s && EN[t] !== undefined) return s.replace(t, EN[t]);
  for (const [rx, rep] of EN_RX) if (rx.test(s)) return s.replace(rx, rep);
  return s;
}
function translateDom(root) {
  if (LANG === 'es' || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  root.querySelectorAll('[title],[placeholder]').forEach(el => {
    if (el.title) el.title = tr(el.title);
    if (el.placeholder) el.placeholder = tr(el.placeholder);
  });
}
// datos del núcleo (se llama cuando ya existen)
function translateData() {
  if (LANG === 'es') return;
  for (const k in MODE_LABEL) MODE_LABEL[k] = tr(MODE_LABEL[k]);
  for (const k in STATIONS) { STATIONS[k].name = tr(STATIONS[k].name); STATIONS[k].desc = tr(STATIONS[k].desc); }
  for (const k in PSTATE) PSTATE[k] = tr(PSTATE[k]);
  PLUGINS.forEach(p => { p.name = tr(p.name); });
  if (typeof OBJ !== 'undefined') for (const k in OBJ) OBJ[k].name = tr(OBJ[k].name);
}
