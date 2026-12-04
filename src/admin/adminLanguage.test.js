import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { LANGUAGE_STORAGE_KEY, readLanguage, writeLanguage } from '../languageStorage.js'
import { adminText } from './adminTranslations.js'

let vite
let AdminLanguagePicker

before(async () => {
  vite = await createServer({
    configFile: './vite.config.js',
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true },
  })
  ;({ AdminLanguagePicker } = await vite.ssrLoadModule('/src/admin/AdminApp.jsx'))
})

after(async () => { await vite?.close() })

test('admin language selector exposes FR and EN with the current choice accessible', () => {
  const markup = renderToStaticMarkup(React.createElement(AdminLanguagePicker, { lang: 'fr', onChange() {} }))
  assert.match(markup, /<details class="admin-language-menu">/)
  assert.match(markup, /aria-label="Changer de langue, français sélectionné"/)
  assert.match(markup, /aria-label="Choisir la langue"/)
  assert.match(markup, /lang="en" aria-pressed="false">EN/)
  assert.match(markup, /lang="fr" aria-pressed="true">FR/)
})

test('admin uses the shared language preference and keeps it while navigating admin routes', async () => {
  const values = new Map()
  const storage = {
    getItem(key) { return values.get(key) ?? null },
    setItem(key, value) { values.set(key, value) },
    removeItem(key) { values.delete(key) },
  }

  assert.equal(writeLanguage('fr', storage), true)
  assert.equal(values.get(LANGUAGE_STORAGE_KEY), 'fr')
  assert.equal(readLanguage(storage), 'fr')
  assert.equal(writeLanguage('en', storage), true)
  assert.equal(readLanguage(storage), 'en')

  const source = await readFile(new URL('./AdminApp.jsx', import.meta.url), 'utf8')
  assert.match(source, /useState\(readLanguage\)/)
  assert.match(source, /writeLanguage\(lang\)/)
  assert.match(source, /<AdminPageContent[\s\S]*?lang=\{lang\}/)
  assert.match(source, /onLanguageChange=\{setLang\}/)
})

test('admin label catalog provides distinct English and French page copy', () => {
  assert.equal(adminText('en', 'Users'), 'Users')
  assert.equal(adminText('fr', 'Users'), 'Utilisateurs')
  assert.equal(adminText('fr', 'Data unavailable for the moment.'), 'Données non disponibles pour le moment.')
  assert.equal(adminText('fr', 'Map unavailable'), 'Carte indisponible')
  assert.equal(adminText('fr', 'Open status'), 'Ouverte')
})

test('admin French catalog translates filters, UTC periods, parcel surfaces, and assistance labels', () => {
  const translations = [
    ['Admin', 'Administrateur'],
    ['Tany Support', 'Assistance Tany'],
    ['Request', 'Demande'],
    ['can reply.', 'peut r\u00e9pondre.'],
    ['Reset filters', 'R\u00e9initialiser les filtres'],
    ['Filtered to sell_category = to_sell.', 'Filtre appliqu\u00e9 : sell_category = to_sell.'],
    ['Distinct parcels with a linked Marketplace message from', 'Parcelles distinctes ayant re\u00e7u un message Marketplace li\u00e9 du'],
    ['to', 'au'],
    ['(UTC, end exclusive).', '(UTC, borne de fin exclue).'],
    ['Filtered to currently visible Marketplace parcels.', 'Filtre appliqu\u00e9 : parcelles actuellement visibles sur le Marketplace.'],
    ['Filtered to manually hidden parcels.', 'Filtre appliqu\u00e9 : parcelles masqu\u00e9es manuellement.'],
    ['Sort parcels', 'Trier les parcelles'],
    ['Declared surface', 'Surface d\u00e9clar\u00e9e'],
    ['Geometry area', 'Surface g\u00e9om\u00e9trique'],
  ]
  for (const [english, french] of translations) {
    assert.equal(adminText('en', english), english)
    assert.equal(adminText('fr', english), french)
  }
})

test('admin sidebar removes Settings while retaining logout', async () => {
  const source = await readFile(new URL('./AdminApp.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /Settings|settings:/)
  assert.doesNotMatch(source, /AdminGlyph section="settings"/)
  assert.match(source, /<AdminGlyph section="logout"\/><span>\{t\('Log out'\)\}<\/span>/)
})

test('profiles dashboard metric labels are translated in French and unchanged in English', () => {
  const translations = [
    ['Profiles currently present', 'Profils encore présents'],
    [
      'Profiles still present in public.profiles at the time of this dashboard snapshot.',
      'Profils encore présents dans public.profiles au moment du relevé du tableau de bord.',
    ],
    ['Open list', 'Ouvrir la liste'],
  ]
  for (const [english, french] of translations) {
    assert.equal(adminText('en', english), english)
    assert.equal(adminText('fr', english), french)
  }
})
