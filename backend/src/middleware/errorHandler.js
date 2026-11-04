const { errorResponse } = require('../utils/apiResponse');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error('--- Unhandled Error ---');
  console.error(err);

  // Prisma unique constraint violation
  if (err.code === 'P2002') {
    const fields = err.meta?.target ? err.meta.target.join(', ') : 'field';
    return errorResponse(res, `A record with this ${fields} already exists`, 409);
  }

  // Prisma record not found
  if (err.code === 'P2025') {
    return errorResponse(res, err.meta?.cause || 'Record not found', 404);
  }

  // Prisma foreign key constraint violation
  if (err.code === 'P2003') {
    const field = err.meta?.field_name || 'relation';
    return errorResponse(res, `Foreign key constraint failed on ${field}`, 400);
  }

  // Handle JSON parse errors
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return errorResponse(res, 'Invalid JSON payload received', 400);
  }

  // Custom status code if assigned
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal server error';

  return errorResponse(
    res,
    message,
    statusCode,
    process.env.NODE_ENV === 'development' ? { stack: err.stack } : null
  );
};

module.exports = errorHandler;
