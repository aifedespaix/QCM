/// <reference path="../pb_data/types.d.ts" />

// Difficulté d'un QCM (`meta.difficulty` de @qcm/core) : decouverte, entrainement, approfondissement.
// Facultative : les QCM publiés avant cette migration n'en ont pas. Sert au filtre de la bibliothèque.
migrate((app) => {
  const qcms = app.findCollectionByNameOrId("qcms")
  qcms.fields.add(new SelectField({
    name: "difficulty",
    maxSelect: 1,
    values: ["decouverte", "entrainement", "approfondissement"],
  }))
  qcms.indexes.push("CREATE INDEX idx_qcms_difficulty ON qcms (status, difficulty)")
  app.save(qcms)
}, (app) => {
  const qcms = app.findCollectionByNameOrId("qcms")
  qcms.indexes = qcms.indexes.filter((index) => !index.includes("idx_qcms_difficulty"))
  qcms.fields.removeByName("difficulty")
  app.save(qcms)
})
