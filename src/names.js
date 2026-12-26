// Names are kept in parts: firstName and lastName (required), middleName, middleInitial and suffix (optional).
// The backend builds the full name for display.
const isBlank = v => !(v || '').trim();

export const nameErrors = p => {
  const e = {};
  if (isBlank(p.firstName)) e.firstName = 'Enter the first name';
  if (isBlank(p.lastName)) e.lastName = 'Enter the last name';
  return e;
};
