# GlitchCLI: sesiones de la terminal

- Escribe **/switch** y pulsa Enter. Usa ↑/↓, Enter para elegir o Esc para cerrar. También puedes escribir /switch gemini, /switch dot, /switch chatgpt o /switch api.
- **Gemini** usa Vertex AI. **ChatGPT** usa la API de OpenAI. **API** usa tu conexión compatible personalizada. **ChatGPT DOT** habla con tu Dot a través del canal privado de Slack. Dot mantiene un historial local independiente; Gemini y la sesión de API mantienen sus propias conversaciones.
- En Dot, **Esc** cancela la espera local, no borra ni vuelve a enviar el mensaje en Slack. Puedes escribir el siguiente mensaje mientras esperas: al pulsar Enter antes de que termine la consulta, se conserva como borrador.
- **RePág/AvPág** recorren el historial local. **/nuevo** lo limpia sin borrar Slack. **/ayuda** o **?** con la barra vacía muestra los comandos de Dot.
- **glitch --dot** entra directo. **glitch dot set-id** y **set-url** cambian el enlace web, no el destino del puente de Slack.
