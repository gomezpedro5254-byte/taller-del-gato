# Taller del gato

Un taller isométrico donde un gato negro en silla con ruedas muestra en vivo lo que hace Claude Code.

## Abrirlo

**App de escritorio (recomendado):** doble clic en `abrir-taller.cmd`. Aparece solo la habitación, recortada y sin fondo, flotando arriba de todo.

- **Mover:** agarrala de la habitación y arrastrala.
- **Tamaño:** la manijita de la esquina (aparece al pasar el mouse) o Ctrl + ruedita. Recuerda dónde y de qué tamaño la dejaste.
- **Clic derecho:** Ajustes, siempre arriba, tamaños, volver a la esquina, ocultar y cerrar. También hay un iconito al lado del reloj de Windows.
- Donde no hay habitación, los clics pasan a la ventana de atrás.

La primera vez hace falta instalarla (una sola vez, ~150 MB):

```powershell
cd app; npm install
```


**Se abre solo:** cuando arrancás una sesión de Claude Code y el taller no está corriendo, el hook levanta el servidor (sin ventana de consola) y abre la ventana compacta. Para apagar eso, editá `config.json`:

```json
{ "auto_servidor": true, "auto_ventana": false }
```

`auto_ventana: false` deja solo el servidor; `auto_servidor: false` apaga todo el arranque automático.

También podés abrirlo a mano: doble clic en `abrir-taller.cmd`. Arranca el servidor local y abre una ventana compacta de Edge, que podés mover y agrandar.

O a mano:

```powershell
python server.py
```

y entrá a http://127.0.0.1:8791 (agregá `?compacto=1` para ver solo la escena).

**Modo compañero:** tocá el botoncito de la esquina de la escena y después **Modo compañero**. Abre una ventanita que queda siempre arriba de todo (Chrome o Edge): la movés a donde quieras y la agrandás o achicás desde los bordes. Solo muestra la escena y una pastillita con el estado actual. Recuerda el último tamaño.

**Ajustes:** todo está detrás de ese único botón de la esquina: gato, taller, sonido, conexión e historial. Las pruebas manuales (estados, eventos, café, plugins) están escondidas en **Simular / Debug**, al pie del menú (o con Ctrl + Shift + D).

## Conexión con Claude Code

Funciona solo, de dos maneras:

- **Sin configurar nada:** el servidor lee en vivo los registros de sesión de `~/.claude/projects` y ve pedidos, herramientas, errores y fin de turno.
- **Con hooks (recomendado):** en Ajustes › Conexión, **Conectar en 1 clic** agrega los hooks a `~/.claude/settings.json` (sin tocar el resto y guardando antes una copia en `settings.json.antes-del-taller`). Con hooks ve además cuándo pide permiso y cuándo compacta. **Desconectar** los saca.

Si hay hooks funcionando, el lector de registros se calla solo para no duplicar eventos.

Todo queda en tu computadora: el servidor solo escucha en 127.0.0.1. Si el taller está cerrado, el hook no hace nada y Claude Code sigue normal.

| Evento de Claude Code | Qué hace el gato |
|---|---|
| Te leyó el pedido | Piensa en el centro, girando la silla |
| Read, Grep, Edit, Write | Escritorio (y lápiz rojo al editar) |
| Bash, PowerShell | Banco técnico |
| Plan / lista de tareas | Pizarra y corcho |
| Agent (subagente) | Entra un mini gato y trabaja hasta que termina |
| Skill | Saca un libro del estante |
| Búsqueda web | Gira la antena |
| Plugins (mcp__…) | Se prende su LED y va a su estación |
| Pide permiso | Te mira y el semáforo se pone amarillo |
| Compacta la conversación | Va a la cafetera |
| Termina | Festeja; si trabajó mucho, bosteza |
| Corre tests y fallan | Sale humo del banco: "¡fsss!" |
| Corre tests y pasan | Estrellitas verdes: "¡pasan!" |
| `git commit` | Saltito y "¡commit!" |
| `git push` / merge | Festejo con papelitos |
| Lee un archivo de más de 400 líneas | "¡uff!" y gotitas de sudor |
| Crea un archivo | "¡nuevo!" |
| Nada por un rato | Se duerme la siesta |

La taza de café muestra el contexto real de la sesión: se vacía a medida que se llena.

En cada estación hace una rutina (tipear, mouse, lupa, láser en la pizarra, notas al corcho, soldar, atornillar, martillar, medir…) y, si hay una herramienta real en curso, elige la que corresponde. Los mini gatos también usan herramientas.

## El .exe

La app empaquetada está en `dist\Taller del gato-win32-x64\Taller del gato.exe`, con accesos directos "Taller del gato" en el escritorio y en el menú Inicio. Si cambiás algo de `app/`, se vuelve a armar con:

```powershell
cd app; npm run empaquetar
```

y los accesos directos se recrean con `crear-accesos.ps1`. Los cambios en `index.html`, `extras.js` o `i18n.js` no necesitan volver a empaquetar: el exe los lee del servidor del taller.

## Dos charlas a la vez

Si tenés dos sesiones de Claude Code trabajando al mismo tiempo, aparece un segundo gato (canela, con collar azul) que sigue a la otra charla: cada uno va a su estación, festeja cuando su charla termina y tiene su propia línea en la barrita. Cuando la segunda charla queda quieta unos minutos, el gato saluda y se va. Con tres o más charlas, los dos gatos se las reparten.

## Mesa de Git

Cuando Claude usa git o gh (status, diff, commit, push, pull requests), el gato va a la mesa de abajo a la derecha: los cambios caen en una cajita, el commit la cierra y le pone un sello verde, y el push la manda volando.

## Mesa de estudio

Cuando Claude usa una skill, el gato va a la mesa de los planos, se pone los anteojitos y la estudia. Y si no le pedís nada por un rato, agarra un libro y se pone a leer.

## Idioma

Español o inglés, en Ajustes › Gato › Idioma. La primera vez usa el idioma de la computadora.

## Personalizar

Abajo de la escena, en **Personalizar el gato y el taller**: nombre, pelaje, color de ojos y de collar, volumen y qué plugins se ven en el estante. Se guarda en el navegador.

## Sonido

Apagado de entrada: tocá **Sonido**. Son ruiditos de trabajo bajitos (teclas, clics, soldador, criquet del destornillador, papel, café, ronroneo) y avisos con marimba de madera; nada de pitidos. El volumen se ajusta en Personalizar.

## Desde código

```js
taller.estado('codigo', 'Revisando auth.ts')   // espera | codigo | plan | banco | cafe | pensando | permiso | error | listo | dormir
taller.herramienta('Edit', 'inicio', 'auth.ts')
taller.emit({ modulo: 'github', estado: 'activo' })
taller.subagente('Revisar tests')
festejo('¡PR mergeado!')
```

## Archivos

- `index.html`: escena, gato, silla, mini gatos y estaciones.
- `extras.js`: conexión en vivo, ventana flotante, objetos nuevos, siesta, luz, sonido, reacciones y personalización.
- `server.py`: servidor local con eventos en vivo.
- `hook.py`: hook de Claude Code (y arranque automático).
- `config.json`: prender o apagar el arranque automático.
- `assets/taller.webp` y `assets/taller-recorte.webp`: la habitación (entera y recortada sin fondo).
- `i18n.js`: textos en inglés (el idioma se elige en Ajustes › Gato).
- `app/`: la app de escritorio (Electron).
