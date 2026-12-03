/// <reference path="../pb_data/types.d.ts" />

// Niveaux multiples (`meta.level: [4e, 3e]` de @qcm/core) : un QCM peut convenir à plusieurs classes.
// `level` reste le niveau principal (le plus jeune) ; `levels` liste tous les niveaux et sert au filtre
// de la bibliothèque (`levels:each ?= "3e"`). Les QCM existants reçoivent leur seul niveau.
migrate((app) => {
  const qcms = app.findCollectionByNameOrId("qcms")
  qcms.fields.add(new SelectField({
    name: "levels",
    maxSelect: 7,
    values: ["primaire", "6e", "5e", "4e", "3e", "lycee", "autre"],
  }))
  app.save(qcms)
  app.db().newQuery("UPDATE qcms SET levels = json_array(level) WHERE level != ''").execute()
}, (app) => {
  const qcms = app.findCollectionByNameOrId("qcms")
  qcms.fields.removeByName("levels")
  app.save(qcms)
})
