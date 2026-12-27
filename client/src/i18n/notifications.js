const TITLES = {
  'Projekt i ri': 'New project',
  'Projekti u përditësua': 'Project updated',
  'Aplikim i ri për grant': 'New grant application',
  'Aplikimi u përditësua': 'Application updated',
  'Kërkesa u përditësua': 'Request updated',
  'Dokument i ri': 'New document',
  'Fjalëkalimi u ndryshua': 'Password changed',
  'Aplikim i ri nga klienti': 'New application from a client',
  'Kërkesë e re nga klienti': 'New request from a client',
  'Detyrë e re': 'New task',
  'Detyra u përditësua': 'Task updated',
}
const PASSWORD_TEXT = 'Nëse nuk e ke ndryshuar ti, kontakto menjëherë administratorin.'
const KINDS = {
  Projekti: { label: 'Project', statuses: 'projectStatuses' },
  Granti: { label: 'Grant', statuses: 'applicationStatuses' },
  Kërkesa: { label: 'Request', statuses: 'requestStatuses' },
  Detyra: { label: 'Task', statuses: 'taskStatuses' },
}
const SENTENCES = [
  [/^Dokumenti “(.*)” është në dispozicion\.$/s, 'The document “$1” is available.'],
  [/^Biznesi “(.*)” aplikoi për grantin “(.*)”\.$/s, 'The business “$1” applied for the grant “$2”.'],
  [/^Biznesi “(.*)” dërgoi kërkesën “(.*)”\.$/s, 'The business “$1” sent the request “$2”.'],
  [/^Të është caktuar detyra “(.*)”\.$/s, 'The task “$1” was assigned to you.'],
]
const TASK_CHANGES = {
  titulli: 'title',
  përshkrimi: 'description',
  afati: 'due date',
  prioriteti: 'priority',
  statusi: 'status',
}

function translateMessage(message, sq, en) {
  if (message === PASSWORD_TEXT) {
    return 'If this was not you, contact the administrator immediately.'
  }
  const sentence = SENTENCES.find(([pattern]) => pattern.test(message))
  if (sentence) return message.replace(...sentence)

  const edited = message.match(/^Detyra “(.*)” u ndryshua: ([^”]+)\.$/s)
  if (edited) {
    const names = edited[2].split(', ').map((name) => TASK_CHANGES[name] ?? name)
    return `Task “${edited[1]}” was changed: ${names.join(', ')}.`
  }

  const change = message.match(
    /^(Projekti|Granti|Kërkesa|Detyra) “(.*)”: statusi “([^”]+)”(?:, progresi (\d+)%)?\.( Ke një shënim të ri\.)?$/s,
  )
  if (!change) return message
  const [, kind, name, statusText, progress, note] = change
  const { label, statuses } = KINDS[kind]
  const status = Object.keys(sq[statuses]).find((key) => sq[statuses][key] === statusText)
  if (!status) return message
  return (
    `${label} “${name}”: status “${en[statuses][status]}”` +
    `${progress ? `, progress ${progress}%` : ''}.${note ? ' You have a new note.' : ''}`
  )
}

export const translateNotification = ({ title, message, ...rest }, sq, en) => ({
  ...rest,
  title: TITLES[title] ?? title,
  message: translateMessage(message, sq, en),
})
