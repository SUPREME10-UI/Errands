const normalizeEmail = email => typeof email === 'string'
  ? email.trim().toLowerCase()
  : '';

export const isAccountBoundToFirebaseIdentity = (account, identity) => {
  const accountEmail = normalizeEmail(account?.email);
  const identityEmail = normalizeEmail(identity?.email);
  return Boolean(accountEmail && identityEmail && accountEmail === identityEmail);
};
