export const profileHeaders = {
  Accept: 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
};

export const profileMutationHeaders = {
  ...profileHeaders,
  'Content-Type': 'application/json',
};

export function sessionExpired(response: Response): boolean {
  return response.status === 401 || response.type === 'opaqueredirect';
}
