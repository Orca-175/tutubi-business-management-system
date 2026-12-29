import type { ProductData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { useEffect, useRef, useState } from 'react';

import { PRODUCT_CATEGORIES } from '../../constants/productCategories';
import { addProduct, editProduct, type ProductFields } from '../../firebase/mutations/products';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import styles from './ProductForm.module.scss';

const IMAGE_TYPES = ['image/avif', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_MB = 5;

interface Props {
  onClose: () => void;
  onSaved: () => void;
  // The product to edit. Leave out to add a new one.
  product?: ProductData;
}

// Dialog for adding or editing a product. Render it only while it's open, so
// each use starts with fresh values.
export function ProductForm({ onClose, onSaved, product }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Numbers are kept as text while typing, so they can be cleared
  const [values, setValues] = useState({
    category: product?.category ?? '',
    description: product?.description ?? '',
    name: product?.name ?? '',
    price: product ? String(product.price) : '',
    shelfLife: product ? String(product.shelfLife) : '',
  });
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState(product?.imageUrl ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }, []);

  function setValue(field: keyof typeof values, value: string) {
    setValues(prev => ({ ...prev, [field]: value }));
  }

  function chooseImage(file: File | undefined) {
    // Nothing was chosen, so keep the current picture
    if (!file) {
      return;
    }

    if (!IMAGE_TYPES.includes(file.type)) {
      setErrorMessage('The picture has to be a JPG, PNG, WebP or AVIF file.');
      return;
    }

    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setErrorMessage(`The picture has to be ${MAX_IMAGE_MB} MB or smaller.`);
      return;
    }

    setErrorMessage('');
    setImage(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  // The browser has already checked that the inputs are filled in and that
  // the numbers are in range
  async function save() {
    const fields: ProductFields = {
      category: values.category as ProductFields['category'],
      description: values.description.trim(),
      name: values.name.trim(),
      price: Number(values.price),
      shelfLife: Number(values.shelfLife),
    };

    if (!fields.name || !fields.description) {
      setErrorMessage('Please fill out all fields.');
      return;
    }

    // Customers see the picture on the homepage
    if (!previewUrl) {
      setErrorMessage('Please choose a picture.');
      return;
    }

    setErrorMessage('');
    setIsSaving(true);

    try {
      if (product) {
        await editProduct(product, fields, image);
      } else {
        await addProduct(fields, image!);
      }
    } catch (error) {
      console.error('Failed to save the product:', error);
      setErrorMessage('Couldn\'t save the product. Please try again.');
      setIsSaving(false);
      return;
    }

    onSaved();
    onClose();
  }

  return (
    <dialog
      aria-labelledby="product-form-heading"
      className={adminModals.modal}
      onCancel={event => {
        // Escape would close the dialog on its own. Leave that to the parent.
        event.preventDefault();

        if (!isSaving) {
          onClose();
        }
      }}
      ref={dialogRef}
    >
      <form
        onSubmit={event => {
          event.preventDefault();
          save();
        }}
      >
        <div className={adminModals.content}>
          <div
            className={adminModals.heading}
            id="product-form-heading"
          >
            {product ? 'Edit product' : 'Add product'}
          </div>

          <hr />

          <div className={adminModals.inputsSection}>
            <label className={styles.input}>
              Product name
              <input
                onChange={event => setValue('name', event.target.value)}
                required
                type="text"
                value={values.name}
              />
            </label>

            <label className={styles.input}>
              Category
              <select
                onChange={event => setValue('category', event.target.value)}
                required
                value={values.category}
              >
                <option disabled value="">Select</option>
                {PRODUCT_CATEGORIES.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>

            <label className={styles.input}>
              Price per kg (PHP)
              <input
                min="0.01"
                onChange={event => setValue('price', event.target.value)}
                required
                step="0.01"
                type="number"
                value={values.price}
              />
            </label>

            <label className={styles.input}>
              Shelf life (days)
              <input
                min="1"
                onChange={event => setValue('shelfLife', event.target.value)}
                required
                step="1"
                type="number"
                value={values.shelfLife}
              />
            </label>

            <label className={classNames(styles.input, styles.fullWidth)}>
              Description
              <textarea
                onChange={event => setValue('description', event.target.value)}
                required
                rows={3}
                value={values.description}
              />
            </label>

            <label className={classNames(styles.input, styles.fullWidth)}>
              Product Picture
              <label className={styles.pictureInput}>
                Upload Picture
                <input
                  accept={IMAGE_TYPES.join(',')}
                  onChange={event => chooseImage(event.target.files?.[0])}
                  type="file"
                />
              </label>
            </label>

          </div>
          {previewUrl && (
            <img
              alt="Preview of the product's picture"
              className={classNames(styles.fullWidth, styles.picturePreview)}
              src={previewUrl}
            />
          )}
        </div>

        {errorMessage && (
          <div
            className={classNames(adminModals.formMessage, adminModals.formMessageError)}
            role="alert"
          >
            {errorMessage}
          </div>
        )}

        <div className={adminModals.buttons}>
          <button
            className={adminModals.closeButton}
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            Close
          </button>

          <button
            className={isSaving ? adminModals.disabledButton : adminModals.confirmButton}
            disabled={isSaving}
            type="submit"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
