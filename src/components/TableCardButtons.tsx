import type { Dispatch, RefObject, SetStateAction } from 'react';

import classNames from 'classnames';
import { BiChevronLeft, BiChevronRight, BiMinus, BiPlus } from 'react-icons/bi';

import common from '../styles/common-styles/AdminCommon.module.scss';

interface Props {
  // Dialog the New button opens. Use onNew instead if it isn't always rendered.
  addFormRef?: RefObject<HTMLDialogElement>;
  isDeleteMode: boolean;
  isMoreExpanded: boolean;
  onNew?: () => void;
  setIsDeleteMode: Dispatch<SetStateAction<boolean>>;
  setIsMoreExpanded: Dispatch<SetStateAction<boolean>>;
}

export function TableCardButtons({
  addFormRef,
  isDeleteMode,
  isMoreExpanded,
  onNew,
  setIsDeleteMode,
  setIsMoreExpanded,
}: Props) {
  return (
    <div className={common.tableCardButtons}>
      <div className={common.moreContainer}>
        <button
          className={common.moreButton}
          onClick={event => {
            event.preventDefault();

              setIsMoreExpanded(!isMoreExpanded);
          }}
        >
          {!isMoreExpanded ? (
            <>
              <BiChevronRight />
            </>
          ) : (
            <>
              <BiChevronLeft />
            </>
          )}
        </button>

        {isMoreExpanded &&
          <button
            className={classNames(
              common.deleteButton,
              isDeleteMode && common.deleteButtonActive,
            )}
            onClick={event => {
              event.preventDefault();

              setIsDeleteMode(!isDeleteMode);
            }}
          >
            <BiMinus /> Delete Items
          </button>
        }
      </div>

      <div>
        {(addFormRef || onNew) &&
          <button
            className={common.newButton}
            onClick={onNew ?? (() => addFormRef.current.showModal())}
          >
            <BiPlus /> New
          </button>
        }
      </div>
    </div>
  );
}

