const multer = require('multer');

function createUpload(configModule) {
  const uploadConfig = configModule.getUploadsConfig();
  const parser = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: uploadConfig.maxFileBytes,
      fieldSize: uploadConfig.maxTextBytes,
      files: uploadConfig.maxFiles,
      fields: uploadConfig.maxFields,
    },
  });
  return parser.fields([
    { name: 'autoTxtFile', maxCount: 1 },
    { name: 'imageFile', maxCount: 1 },
  ]);
}

module.exports = { createUpload };
