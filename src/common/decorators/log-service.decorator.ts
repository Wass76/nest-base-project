export function LogService() {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const className = target.constructor.name;
      const methodName = `${className}.${propertyKey}`;
      const startTime = Date.now();

      const logger = this.logger;

      if (logger && typeof logger.logServiceCall === 'function') {
        logger.logServiceCall(methodName, {
          arguments: args.map((arg) =>
            typeof arg === 'object'
              ? JSON.stringify(arg).substring(0, 100)
              : arg,
          ),
        });
      }

      try {
        const result = await originalMethod.apply(this, args);
        const duration = Date.now() - startTime;

        if (logger && typeof logger.logServiceResult === 'function') {
          logger.logServiceResult(methodName, duration, result);
        }

        return result;
      } catch (error) {
        if (logger && typeof logger.logException === 'function') {
          logger.logException(error as Error, methodName);
        }

        throw error;
      }
    };

    return descriptor;
  };
}
