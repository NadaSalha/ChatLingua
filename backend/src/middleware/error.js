class CustomError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const errorHandler = (error, req, res, next) => {
  console.debug(error);
  const message = error?.message || 'Something went wrong';
  res.status(error?.status || 500).json({
    success: false,
    message,
    error: message,
  });
};

module.exports = { errorHandler, CustomError };