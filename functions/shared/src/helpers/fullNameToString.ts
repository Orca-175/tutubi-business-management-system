import type { FullName } from '../interfaces.js';

export function fullNameToString(fullName: FullName) {
  if (fullName.firstName === '' || fullName.lastName === '') {
    return '';
  }

  const firstName = fullName.firstName;
  const middleInitial = fullName.middleName === '' ? [] : fullName.middleName[0] + '.';
  const lastName = fullName.lastName;

  return `${[firstName, middleInitial, lastName].flat().join(' ')}`;
}

