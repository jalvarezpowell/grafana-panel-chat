import { config } from '@grafana/runtime';

// Grafana truncates link titles in the panel menu at 25 characters.
const en = {
  linkTitle: 'Ask AI about this panel',
  linkDescription: 'Open a chat about the data, data sources, queries and variables of this panel',
  modalTitle: 'Ask AI',
  untitledPanel: 'untitled panel',
  loading: 'Loading…',
  checking: 'Checking AI availability…',
  thinking: 'Thinking…',
  suggestions: [
    'Interpret the results of this panel',
    'Are there spikes or unusual values?',
    'Where does the data come from, and what does each query do?',
    'Which variables affect this panel, and what are their values?',
  ],
  conversation: 'Conversation',
  inputLabel: 'Question about the panel',
  inputPlaceholder: 'Ask about the data, data sources, variables…',
  send: 'Send',
  retry: 'Retry',
  newConversation: 'New conversation',
  showContext: 'Show the panel data that is sent to the AI provider',
  errorTitle: 'Could not get an answer',
  unknownError: 'Unknown error',
  emptyAnswer: 'The model returned an empty answer.',
  noTokensLeft: 'The model reached the token limit before answering. Try a more specific question.',
  truncated: 'The answer was cut off at the token limit.',
  unavailableTitle: 'AI is not available yet',
  unavailableBody:
    'This chat uses the Grafana LLM plugin, which holds the AI provider and its key. Ask an administrator to install it, enable it and choose a provider.',
  unavailableLink: 'Open the Grafana LLM configuration',
  readyTitle: 'AI is ready',
  configTab: 'Configuration',
  promptLabel: 'System prompt',
  promptHelp:
    'Instructions that the AI receives with every question, for the whole organization. The panel data is added after them. The original prompt asks the AI to answer in the language of the question, not to make up data and to ignore instructions hidden in the data: if you remove those rules, it may stop following them.',
  promptTooLong: (max: number) => `The prompt can have up to ${max} characters.`,
  restorePrompt: 'Restore the original prompt',
  questionsLabel: 'Suggested questions',
  questionsHelp:
    'One per line, shown when the chat opens. The AI answers in the language of each question. The original questions follow the Grafana language of each person.',
  tooManyQuestions: (max: number) => `You can add up to ${max} questions.`,
  restoreQuestions: 'Restore the original questions',
  noSecrets: 'Do not write passwords or keys here: other Grafana users can read these settings.',
  save: 'Save',
  saving: 'Saving…',
  settingsSaved: 'Settings saved. They apply the next time a chat is opened.',
  settingsSaveError: 'Could not save the settings',
  settingsLoadError: 'Could not read the settings',
  howToUse:
    'To use the chat, open a dashboard outside edit mode. In a panel menu, choose “Extensions”, then “Ask AI about this panel”.',
  privacy:
    'When someone asks a question, the queries, the variables and a summary of the results of that panel are sent to the AI provider. The chat shows the exact content.',
};

type Messages = typeof en;

const es: Messages = {
  linkTitle: 'Preguntar a la IA',
  linkDescription: 'Abre un chat sobre los datos, fuentes, consultas y variables de este panel',
  modalTitle: 'Preguntar a la IA',
  untitledPanel: 'panel sin título',
  loading: 'Cargando…',
  checking: 'Comprobando la IA…',
  thinking: 'Pensando…',
  suggestions: [
    'Interpreta los resultados de este panel',
    '¿Hay picos o valores anómalos?',
    '¿De qué fuentes salen los datos y qué hace cada consulta?',
    '¿Qué variables afectan a este panel y qué valor tienen?',
  ],
  conversation: 'Conversación',
  inputLabel: 'Pregunta sobre el panel',
  inputPlaceholder: 'Pregunta por los datos, las fuentes, las variables…',
  send: 'Enviar',
  retry: 'Reintentar',
  newConversation: 'Nueva conversación',
  showContext: 'Ver los datos del panel que se envían al proveedor de IA',
  errorTitle: 'No se pudo obtener la respuesta',
  unknownError: 'Error desconocido',
  emptyAnswer: 'El modelo devolvió una respuesta vacía.',
  noTokensLeft: 'El modelo agotó el límite de tokens antes de responder. Prueba con una pregunta más concreta.',
  truncated: 'La respuesta se cortó al llegar al límite de tokens.',
  unavailableTitle: 'La IA todavía no está disponible',
  unavailableBody:
    'Este chat usa el plugin Grafana LLM, donde se configuran el proveedor de IA y su clave. Pide a un administrador que lo instale, lo active y elija un proveedor.',
  unavailableLink: 'Abrir la configuración de Grafana LLM',
  readyTitle: 'La IA está lista',
  configTab: 'Configuración',
  promptLabel: 'Prompt del sistema',
  promptHelp:
    'Instrucciones que la IA recibe con cada pregunta, para toda la organización. Los datos del panel se añaden después. El prompt original le pide responder en el idioma de la pregunta, no inventar datos e ignorar órdenes escondidas en los datos: si borras esas reglas, puede dejar de cumplirlas.',
  promptTooLong: (max: number) => `El prompt puede tener hasta ${max} caracteres.`,
  restorePrompt: 'Restaurar el prompt original',
  questionsLabel: 'Preguntas sugeridas',
  questionsHelp:
    'Una por línea; aparecen al abrir el chat. La IA responde en el idioma de cada pregunta. Las preguntas originales siguen el idioma de Grafana de cada persona.',
  tooManyQuestions: (max: number) => `Puedes poner hasta ${max} preguntas.`,
  restoreQuestions: 'Restaurar las preguntas originales',
  noSecrets: 'No escribas contraseñas ni claves aquí: otros usuarios de Grafana pueden leer estos ajustes.',
  save: 'Guardar',
  saving: 'Guardando…',
  settingsSaved: 'Ajustes guardados. Se aplican la próxima vez que se abra un chat.',
  settingsSaveError: 'No se pudieron guardar los ajustes',
  settingsLoadError: 'No se pudieron leer los ajustes',
  howToUse:
    'Para usar el chat, abre un dashboard fuera del modo edición. En el menú de un panel, elige «Extensiones» y después «Preguntar a la IA».',
  privacy:
    'Al preguntar se envían al proveedor de IA las consultas, las variables y un resumen de los resultados de ese panel. El chat muestra el contenido exacto.',
};

/** Follows the language chosen in Grafana. English is the fallback. */
export function messages(): Messages {
  const language: string | undefined = config.bootData?.user?.language;
  return language?.toLowerCase().startsWith('es') ? es : en;
}
