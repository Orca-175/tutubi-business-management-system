import type { ProductData, Purchase, Supplier, SupplierData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { addDoc, collection, getDocs, orderBy, query, Timestamp } from 'firebase/firestore';
import {
  type Dispatch,
  Fragment,
  type SetStateAction,
  useEffect,
  useState,
} from 'react';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { rawMaterials } from 'shared/raw-materials';

import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { productConverter } from '../../firebase/converters/collectionConverters';
import { db } from '../../firebase/firebase';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import styles from './MakePurchase.module.scss';

interface ProductInputRow {
  // React key when a new product text input row is added
  key: string;

  productId: string;
  productName: string;
  quantity: number;
}

interface ProductsInputsRowsProps {
  productsInputs: ProductInputRow[];
  setProductsInputs: Dispatch<SetStateAction<ProductInputRow[]>>;
}

export function PurchasesForm() {
  // Only the values the user edits are kept as state.
  // Computed values (total, createdAt, supplier name fields)
  // are derived when the purchase is submitted.
  const [supplierId, setSupplierId] = useState('');
  const [contactMethod, setContactMethod] = useState('');
  const [isPreCut, setIsPreCut] = useState(false);

  const [suppliers, setSuppliers] = useState<SupplierData[]>([]);

  useEffect(() => {
    async function getSuppliers() {
      const docs = (await getDocs(query(
        collection(db, collections.suppliers)
          .withConverter(getCollectionConverter<Supplier>()),
        orderBy('businessName'),
      ))).docs;

      setSuppliers(docs.map(doc => ({ ...doc.data(), docId: doc.id })));
    }

    getSuppliers();
  }, []);

  const createEmptyRow = (): ProductInputRow => ({
    key: crypto.randomUUID(),
    productId: '',
    productName: '',
    quantity: 0,
  });

  const [productsInputs, setProductsInputs] = useState<ProductInputRow[]>([
    createEmptyRow(),
  ]);

  const [formMessage, setFormMessage] = useState({ message: '', type: ''});

  return (
    <>
      <form
        className={adminCommon.card}
        onSubmit={async event => {
          event.preventDefault();

          try {
            const supplier = suppliers.find(supplier => supplier.docId === supplierId);

            if (!supplier || contactMethod === '') {
              throw new Error('Please select a supplier and contact method.');
            }

            // Pre-cut rows hold a product and non-pre-cut rows hold a raw
            // material, but both are stored in productId
            const hasInvalidRow = productsInputs.some(row =>
              row.productId === '' || !(row.quantity > 0),
            );

            if (hasInvalidRow) {
              throw new Error('Please fill out every product with a quantity above 0.');
            }

            // purchaseNumber and batchNumber are left blank here.
            // The handlePurchaseCreated cloud function assigns them.
            // priceCost and total are filled in after the purchase is confirmed.
            const purchase: Purchase = {
              batchNumber: '',
              createdAt: Timestamp.now(),
              errorList: [],
              isConfirmed: false,
              isEmailSent: false,
              isPreCut,
              itemList: productsInputs.map(row => ({
                priceCost: 0,
                productId: row.productId,
                productName: row.productName.trim(),
                quantity: row.quantity,
                total: 0,
              })),
              purchaseNumber: 0,
              supplierId: supplier.docId,
              supplierName: supplier.businessName,
              total: 0,
            };

            await addDoc(
              collection(db, collections.purchases)
                .withConverter(getCollectionConverter<Purchase>()),
              purchase,
            );

            setSupplierId('');
            setContactMethod('');
            setProductsInputs([createEmptyRow()]);
            setFormMessage({ message: 'Purchase submitted successfully!', type: 'success' });
          } catch (error) {
            setFormMessage({ message: error.message, type: 'error' });
          }
        }}
      >
        <div className={adminModals.content}>
          <h2>Make a Purchase</h2>

          <hr />

          <div className={adminModals.inputsSection}>
            <label className={adminModals.input}>
              Supplier
              <select
                onChange={event => setSupplierId(event.target.value)}
                value={supplierId}
              >
                <option disabled value="">Select</option>

                {suppliers.map(supplier => (
                  <option key={supplier.docId} value={supplier.docId}>
                    {supplier.businessName}
                  </option>
                ))}
              </select>
            </label>

            <label className={adminModals.input}>
              Contact method
              <select
                onChange={event => setContactMethod(event.target.value)}
                value={contactMethod}
              >
                <option disabled value="">Select</option>
                <option value="email">Automatic Email</option>
                <option value="other">Other</option>
              </select>
            </label>
          </div>

          <hr />

          <label className={adminModals.inputCheckboxRow}>
            Pre-cut
            <input
              checked={isPreCut}
              onChange={() => {
                setIsPreCut(prev => !prev);

                // The two modes use different inputs, so start over with
                // a single empty row.
                setProductsInputs([createEmptyRow()]);
              }}
              type="checkbox"
            />
          </label>

          <div className={adminModals.inputsSection}>
            {isPreCut ? (
              <ProductsInputsRowsPreCut
                productsInputs={productsInputs}
                setProductsInputs={setProductsInputs}
              />
            ) : (
              <ProductsInputsRows
                productsInputs={productsInputs}
                setProductsInputs={setProductsInputs}
              />
            )}
          </div>

          <div className={styles.rowButtons}>
            {productsInputs.length > 1 &&
              <button
                className={styles.removeRow}
                onClick={event => {
                  event.preventDefault();

                  setProductsInputs(prev => {
                    const newProductsInputs = [...prev];
                    newProductsInputs.pop();

                    return newProductsInputs;
                  });
                }}
              >
                Remove
              </button>
            }
            <button
              className={styles.addRow}
              onClick={event => {
                event.preventDefault();

                setProductsInputs(prev => {
                  const newProductsInputs = [...prev];
                  newProductsInputs.push(createEmptyRow());

                  return newProductsInputs;
                });
              }}
            >
              Add
            </button>
          </div>
        </div>

        {formMessage.message !== '' &&
          <div
            className={classNames(
              adminModals.formMessage,
              formMessage.type === 'error' ? (
                adminModals.formMessageError
              ) : formMessage.type === 'success' && (
                adminModals.formMessageSuccess
              ),
            )}
          >
            {formMessage.message}
          </div>
        }

        <div className={adminModals.buttons}>
          <div></div>

          <button
            className={adminModals.confirmButton}
            type="submit"
          >
            Submit
          </button>
        </div>
      </form>
    </>
  );
}

// Whether a product or raw material is already selected in another row, so
// the same one can't be listed twice in a purchase
function isSelectedInOtherRow(
  productsInputs: ProductInputRow[],
  rowIndex: number,
  productId: string,
) {
  return productsInputs.some((row, index) => index !== rowIndex && row.productId === productId);
}

function ProductsInputsRows({
  productsInputs,
  setProductsInputs,
}: ProductsInputsRowsProps) {
  return productsInputs.map((productInput, index) => {
    return (
      <Fragment key={productInput.key}>
        <label className={adminModals.input}>
          Product
          <select
            onChange={event => {
              const productId = event.target.value;
              const productName = rawMaterials.find(rawMaterial =>
                rawMaterial.id === productId,
              )?.name ?? '';

              setProductsInputs(prev => prev.map((row, rowIndex) =>
                rowIndex === index ? { ...row, productId, productName } : row,
              ));
            }}
            value={productInput.productId}
          >
            <option value="">Select</option>
            {rawMaterials.map(rawMaterial => (
              <option
                disabled={isSelectedInOtherRow(productsInputs, index, rawMaterial.id)}
                key={rawMaterial.id}
                value={rawMaterial.id}
              >
                {rawMaterial.name}
              </option>
            ))}
          </select>
        </label>

        <label className={adminModals.input}>
          Quantity
          <input
            onChange={event => {
              const quantity = Number(event.target.value);

              setProductsInputs(prev => prev.map((row, rowIndex) =>
                rowIndex === index ? { ...row, quantity } : row,
              ));
            }}
            placeholder="kg"
            type="number"
            value={productInput.quantity === 0 ? '' : productInput.quantity}
          />
        </label>
      </Fragment>
    );
  });
}

function ProductsInputsRowsPreCut({
  productsInputs,
  setProductsInputs,
}: ProductsInputsRowsProps) {
  const [products, setProducts] = useState<ProductData[]>([]);

  useEffect(() => {
    async function getProducts() {
      const docs = (await getDocs(query(
        collection(db, collections.products)
          .withConverter(productConverter),
        orderBy('name'),
      ))).docs;

      setProducts(docs.map(doc => ({ ...doc.data(), docId: doc.id })));
    }

    getProducts();
  }, []);

  return productsInputs.map((productInput, index) => {
    return (
      <Fragment key={productInput.key}>
        <label className={adminModals.input}>
          Product
          <select
            onChange={event => {
              const productId = event.target.value;
              const productName = products.find(product =>
                product.docId === productId,
              ).name;

              setProductsInputs(prev => prev.map((row, rowIndex) =>
                rowIndex === index ? { ...row, productId, productName } : row,
              ));
            }}
            value={productInput.productId}
          >
            <option value="">Select</option>
            {products.map(product => (
              <option
                disabled={isSelectedInOtherRow(productsInputs, index, product.docId)}
                key={product.docId}
                value={product.docId}
              >
                {product.name}
              </option>
            ))}
          </select>
        </label>

        <label className={adminModals.input}>
          Quantity
          <input
            onChange={event => {
              const quantity = Number(event.target.value);

              setProductsInputs(prev => prev.map((row, rowIndex) =>
                rowIndex === index ? { ...row, quantity } : row,
              ));
            }}
            placeholder="kg"
            type="number"
            value={productInput.quantity === 0 ? '' : productInput.quantity}
          />
        </label>
      </Fragment>
    );
  });
}

