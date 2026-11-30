import { doc, setDoc } from 'firebase/firestore';
import { useContext, useState } from 'react';

import type { FormMessage } from '../../interfaces/FormMessage';
import type { Data, InputFormProps } from './DataFormProps';

import { TabledPageContext } from '../../context/TabledPageContext';
import { db } from '../../firebase/firebase';
import { cloneFirestoreData } from '../../utils/helpers/cloneFirestoreData';
import { DataForm } from './DataForm';

interface Props<T> extends InputFormProps<T> {
  cleanupDataForDialogs: () => void;
  collectionString: string;
  initialData: Data<T>;
}

// A wrapper for DataForm for general editing of data in the database.
// If you need something more specialized, you should make your own wrapper
export function EditDataForm<T>(props: Props<T>) {
  const { collectionString, initialData } = props;

  const [data, setData] = useState<Data<T>>(initialData);
  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  return (
    <DataForm
      { ...props }
      data={data}
      formMessage={formMessage}
      onSubmit={async () => {
        try {
          for (const [key, value] of Object.entries(data)) {
            if (key === 'createdAt') {
              continue;
            } else if (value === '' || value === '0') {
              throw new Error('Please fill out all fields');
            }
          }

          const newData = cloneFirestoreData(data);
          delete newData.docId;

          await setDoc(doc(db, collectionString, data.docId), newData);
          setFormMessage({ message: 'Data edited successfully!', type: 'success'});
          refreshPage();
        } catch (error) {
          setFormMessage({ message: error.message, type: 'error'});
        }
      }}
      setData={setData}
    />
  );
}

