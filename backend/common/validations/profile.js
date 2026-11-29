const Joi = require("joi");

const profileSchema = Joi.object({
  // min/max rather than valid(): a valid() match bypasses disallow() below.
  native_language_id: Joi.number()
    .integer()
    .min(1)
    .max(7)
    .required(),

  learning_language_id: Joi.number()
    .integer()
    .min(1)
    .max(7)
    .disallow(Joi.ref("native_language_id"))
    .required(),

  image: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .allow(null, "")
    .optional(),
});

module.exports = profileSchema;
