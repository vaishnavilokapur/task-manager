function validate(schemas = {}) {
  return function validateRequest(req, res, next) {
    try {
      req.validated = req.validated || {};

      if (schemas.params) {
        req.validated.params = schemas.params.parse(req.params);
      }

      if (schemas.query) {
        req.validated.query = schemas.query.parse(req.query);
      }

      if (schemas.body) {
        const parsedBody = schemas.body.parse(req.body);
        req.validated.body = parsedBody;
        req.body = parsedBody;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = validate;

