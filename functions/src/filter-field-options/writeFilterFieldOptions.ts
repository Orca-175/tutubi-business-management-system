import { onDocumentWritten } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { syncFilterFieldOptions } from './syncFilterFieldOptions';

// optionFields are the dotted paths of the fields that the collection's
// select filters use (ex. 'role.name' for employees). Keep them in sync with
// the select filters of the collection's page.
export function getWriteFilterFieldOptions(
  collectionString: typeof collections[keyof typeof collections],
  optionFields: string[],
) {
  return onDocumentWritten(`${collectionString}/{${collectionString}DocumentId}`, async event => {
    // before is undefined on create, and after is undefined on delete
    await syncFilterFieldOptions(
      collectionString,
      optionFields,
      event.data?.before.data(),
      event.data?.after.data(),
    );
  });
}
