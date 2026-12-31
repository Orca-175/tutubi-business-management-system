import type { RefObject } from 'react';
import type { SupplyOrderError } from 'shared/interfaces';
import type { SupplyOrder } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { rawMaterials } from 'shared/raw-materials';

import type { FormMessage } from '../../interfaces/FormMessage';

import { TabledPageContext } from '../../context/TabledPageContext';
import { productConverter } from '../../firebase/converters/collectionConverters';
import { db } from '../../firebase/firebase';
import { flagItemError } from '../../firebase/mutations/supplyOrderErrors';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import styles from './FlagErrorForm.module.scss';

export interface ItemToFlag {
  isPreCut: boolean;
  item: SupplyOrder['itemList'][number];
  itemIndex: number;
  supplyOrderDocId: string;
}

interface Props {
  cleanupDataForDialogs?: () => void;
  formRef: RefObject<HTMLDialogElement>;
  itemToFlag: ItemToFlag;
}

const errorTypes: SupplyOrderError['type'][] = ['Incorrect price', 'Incorrect product', 'Incorrect quantity'];

// For when what arrived isn't one of the business's products
const UNLISTED_PRODUCT = 'unlisted';

export function FlagErrorForm({
  cleanupDataForDialogs,
  formRef,
  itemToFlag: { isPreCut, item, itemIndex, supplyOrderDocId },
}: Props) {
  const [errorType, setErrorType] = useState<'' | SupplyOrderError['type']>('');

  // What arrived. Only the inputs for the chosen error type are shown and used.
  const [priceCost, setPriceCost] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');

  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);

  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  useEffect(() => {
    async function getProducts() {
      const { docs } = await getDocs(query(
        collection(db, collections.products).withConverter(productConverter),
        orderBy('name'),
      ));

      setProducts(docs.map(doc => ({ id: doc.id, name: doc.data().name })));
    }

    getProducts();
  }, []);

  // Non-pre-cut orders are for raw materials instead of products
  const productOptions = isPreCut ? products : rawMaterials;

  // The ordered values, with what's wrong replaced by what arrived
  const getReceived = (): SupplyOrderError['received'] => {
    const received = {
      priceCost: item.priceCost,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
    };

    if (errorType === 'Incorrect price') {
      if (!(Number(priceCost) > 0) || Number(priceCost) === item.priceCost) {
        throw new Error('Enter the price that was charged, if it\'s different from the order.');
      }

      return { ...received, priceCost: Number(priceCost) };
    }

    if (quantity === '' || !(Number(quantity) >= 0)) {
      throw new Error('Enter the quantity that was received.');
    }

    if (errorType === 'Incorrect quantity') {
      if (Number(quantity) === item.quantity) {
        throw new Error('The quantity received is the same as the order.');
      }

      return { ...received, quantity: Number(quantity) };
    }

    if (productId === '' || Number(quantity) === 0) {
      throw new Error('Enter the product that was received and its quantity.');
    }

    return {
      ...received,
      productId: productId === UNLISTED_PRODUCT ? '' : productId,
      productName: productOptions.find(product => product.id === productId)?.name ?? 'an unlisted product',
      quantity: Number(quantity),
    };
  };

  return (
    <form
      onSubmit={async event => {
        event.preventDefault();

        try {
          if (errorType === '') {
            throw new Error('Please choose an error type.');
          }

          await flagItemError(supplyOrderDocId, itemIndex, {
            received: getReceived(),
            type: errorType,
          });

          refreshPage();
          formRef.current.close();
          cleanupDataForDialogs?.();
        } catch (error) {
          setFormMessage({
            message: error instanceof Error ? error.message : 'Something went wrong.',
            type: 'error',
          });
        }
      }}
    >
      <dialog
        className={adminModals.modal}
        onCancel={() => cleanupDataForDialogs?.()}
        ref={formRef}
      >
        <div className={adminModals.content}>
          <div className={adminModals.heading}>
            <div>Flag error</div>
            <div className={styles.headerProductName}>{item.productName}</div>
          </div>

          <hr />

          <div className={adminModals.inputsSection}>
            <label className={adminModals.input}>
              Error type
              <select
                onChange={event => setErrorType(event.target.value as SupplyOrderError['type'])}
                value={errorType}
              >
                <option disabled value="">Select</option>

                {errorTypes.map(type => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <div></div>

            {errorType === 'Incorrect price' &&
              <label className={adminModals.input}>
                Price charged
                <input
                  min="0"
                  onChange={event => setPriceCost(event.target.value)}
                  placeholder="PHP per kg"
                  step="any"
                  type="number"
                  value={priceCost}
                />
              </label>
            }

            {errorType === 'Incorrect product' &&
              <label className={adminModals.input}>
                Product received
                <select
                  onChange={event => setProductId(event.target.value)}
                  value={productId}
                >
                  <option disabled value="">Select</option>

                  {productOptions.filter(product => product.id !== item.productId).map(product => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}

                  <option value={UNLISTED_PRODUCT}>Not in this list</option>
                </select>
              </label>
            }

            {(errorType === 'Incorrect product' || errorType === 'Incorrect quantity') &&
              <label className={adminModals.input}>
                Quantity received
                <input
                  min="0"
                  onChange={event => setQuantity(event.target.value)}
                  placeholder="kg"
                  step="any"
                  type="number"
                  value={quantity}
                />
              </label>
            }
          </div>
        </div>

        {formMessage.message !== '' &&
          <div
            className={classNames(
              adminModals.formMessage,
              formMessage.type === 'error' && adminModals.formMessageError,
            )}
          >
            {formMessage.message}
          </div>
        }

        <div className={adminModals.buttons}>
          <button
            className={adminModals.closeButton}
            onClick={event => {
              event.preventDefault();

              formRef.current.close();
              cleanupDataForDialogs?.();
            }}
            type="button"
          >
            Close
          </button>

          <button
            className={adminModals.deleteButton}
            type="submit"
          >
            Flag error
          </button>
        </div>
      </dialog>
    </form>
  );
}
