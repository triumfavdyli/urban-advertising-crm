import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import en from '../src/i18n/en.js'
import { translateNotification } from '../src/i18n/notifications.js'
import sq from '../src/i18n/sq.js'

const flatten = (texts, path = '') =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'object' ? flatten(value, `${path}${key}.`) : [[path + key, value]],
  )

test('both languages have the same texts, in the same order', () => {
  assert.deepEqual(
    flatten(en).map(([key]) => key),
    flatten(sq).map(([key]) => key),
  )
  for (const [key, value] of [...flatten(sq), ...flatten(en)]) {
    assert.ok(typeof value === 'string' && value.trim(), key)
  }
})

test('no Albanian text is left in English', () => {
  const albanian = flatten(en).filter(([, value]) => /[ëç]/i.test(value))
  assert.deepEqual(albanian.map(([key]) => key), ['switchLanguage'])
  const sectionOf = Object.fromEntries(flatten(sq))
  const same = flatten(en).filter(([key, value]) => sectionOf[key] === value && /[a-z]{3}/i.test(value))
  const allowed = /^(Urban Advertising CRM|Email|Leads?|Partner|Administrator|Draft|Marketing|PDF|JPG|PNG|Word|Excel|Grant)$/
  assert.deepEqual(same.filter(([, value]) => !allowed.test(value)), [])
})

test('every text used in the code exists', () => {
  const files = readdirSync(new URL('../src', import.meta.url), { recursive: true })
    .map(String)
    .filter((name) => /\.jsx?$/.test(name) && !name.includes('i18n'))
  for (const name of files) {
    const code = readFileSync(new URL(`../src/${name.replaceAll('\\', '/')}`, import.meta.url), 'utf8')
    const needsBoth = /NotificationList|businessImport/.test(name)
    assert.ok(!code.includes('i18n/sq') || needsBoth, name)
    assert.ok(!/[ëç]/i.test(code), `${name} has text outside of i18n`)
    for (const [, path] of code.matchAll(/(?<![\w.])t\.([a-zA-Z_]+(?:\.[a-zA-Z_]+)*)/g)) {
      let value = sq
      for (const key of path.split('.')) {
        if (typeof value !== 'object') break
        value = value[key]
        assert.ok(value !== undefined, `${name}: t.${path}`)
        if (Array.isArray(value)) break
      }
    }
  }
})

test('every notification of the backend is translated', () => {
  const translate = (title, message) => {
    const result = translateNotification({ id: 1, title, message }, sq, en)
    assert.equal(result.id, 1)
    return `${result.title} | ${result.message}`
  }
  assert.equal(
    translate('Projekt i ri', 'Projekti “Faqja “A””: statusi “I planifikuar”.'),
    'New project | Project “Faqja “A””: status “Planned”.',
  )
  assert.equal(
    translate('Projekti u përditësua', 'Projekti “P”: statusi “Në progres”, progresi 40%.'),
    'Project updated | Project “P”: status “In progress”, progress 40%.',
  )
  assert.equal(
    translate('Aplikimi u përditësua', 'Granti “G”: statusi “I aprovuar”. Ke një shënim të ri.'),
    'Application updated | Grant “G”: status “Approved”. You have a new note.',
  )
  assert.equal(
    translate('Kërkesa u përditësua', 'Kërkesa “K”: statusi “E përfunduar”.'),
    'Request updated | Request “K”: status “Completed”.',
  )
  assert.equal(
    translate('Dokument i ri', 'Dokumenti “Plani.pdf” është në dispozicion.'),
    'New document | The document “Plani.pdf” is available.',
  )
  assert.match(
    translate(
      'Fjalëkalimi u ndryshua',
      'Nëse nuk e ke ndryshuar ti, kontakto menjëherë administratorin.',
    ),
    /^Password changed \| If this was not you/,
  )
  assert.equal(
    translate('Aplikim i ri nga klienti', 'Biznesi “A “B”” aplikoi për grantin “G”.'),
    'New application from a client | The business “A “B”” applied for the grant “G”.',
  )
  assert.equal(
    translate('Kërkesë e re nga klienti', 'Biznesi “A” dërgoi kërkesën “K $1”.'),
    'New request from a client | The business “A” sent the request “K $1”.',
  )
  assert.equal(
    translate('Detyrë e re', 'Të është caktuar detyra “T”.'),
    'New task | The task “T” was assigned to you.',
  )
  assert.equal(
    translate(
      'Detyra u përditësua',
      'Detyra “T” u ndryshua: titulli, përshkrimi, afati, prioriteti, statusi.',
    ),
    'Task updated | Task “T” was changed: title, description, due date, priority, status.',
  )
  assert.equal(translate('Tjetër', 'Tekst i lirë'), 'Tjetër | Tekst i lirë')

  const services = new URL('../../server/services/', import.meta.url)
  const code = readdirSync(services).map((name) => readFileSync(new URL(name, services), 'utf8')).join('\n')
  const titles = [
    ...code.matchAll(/(?<!function )notify(?:Clients|Staff|User)\([^'`]*'([^']+)'|title: '([A-ZË][^']+)'/g),
  ].map(([, ...groups]) => groups.find(Boolean))
  assert.equal(new Set(titles).size, 11, titles.join())
  for (const title of titles) assert.ok(!translate(title, '').startsWith(title), title)
  for (const [kind, section] of [
    ['Projekti', 'projectStatuses'],
    ['Granti', 'applicationStatuses'],
    ['Kërkesa', 'requestStatuses'],
    ['Detyra', 'taskStatuses'],
  ]) {
    for (const [status, text] of Object.entries(sq[section])) {
      assert.ok(code.includes(`'${text}'`), `the backend words ${status} differently`)
      const message = translate('', `${kind} “X”: statusi “${text}”.`)
      assert.ok(message.endsWith(`: status “${en[section][status]}”.`), message)
    }
  }
})
