const NODE_ENV_KEY = ['NODE', 'ENV'].join('_');

export function getNodeEnv(): string {
  return process.env[NODE_ENV_KEY] || 'development';
}

export function isProductionEnv(): boolean {
  return getNodeEnv() === 'production';
}

export function isTestEnv(): boolean {
  return getNodeEnv() === 'test' || Boolean(process.env.VITEST);
}
