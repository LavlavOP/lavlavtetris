import React, { useMemo, useState } from 'react';
import { Cell, flexRender } from '@tanstack/react-table';
import { TableCell, Tooltip } from '@mui/material';
import { makeStyles } from '@mui/styles';
import CellValueDialog from '../../../CellValueDialog';
import useTranslation, { useConditionalTranslation } from '../../../hooks/useTranslation';
import { FeatureAttributeValue, FileMetadata } from '../../../types/FileMetadata';
import { ATTRIBUTES_COLUMN_NAME, LAYERS_COLUMN_NAME, LINK_COLUMN_NAME } from '../../../consts/general';
import ROUTES from '../../../consts/routes';
import {
  AddShoppingCart,
  NotListedLocation,
  WarningRounded,
  ZoomIn,
  LocationOn,
  KeyboardArrowLeft,
  KeyboardArrowDown
} from '@mui/icons-material';
import { FeatureRow, FileRow, ModelRow } from '../../../types/ReactTable';
import { Layer } from '../../../types/ReactTable';
import {
  checkAllNotAnchored,
  checkAllSpatialReferencesIsGuessed,
  hasIsGuessedWarning,
  hasWarning,
  isGuessedStylesIcons
} from './IsAnchorColumn';

interface Props<T> {
  cell: Cell<T, unknown>;
  addToCart: (fileId: string) => void;
  coordsURL: string;
  filesInCart: FileMetadata[];
}

const useTooltipStyles = makeStyles(() => ({
  tooltip: (props: { isTable: boolean }) =>
    props.isTable
      ? {
          maxWidth: 'min-content'
        }
      : {}
}));

// IMPORTANT: create once (NOT inside the component)
const useIsGuessedStyles = makeStyles(isGuessedStylesIcons);

export const ModelDataTableCell = <T extends ModelRow>(props: Props<T>) => {
  const { cell, addToCart, coordsURL, filesInCart } = props;

  const [cellDialogOpen, setCellDialogOpen] = useState(false);

  const conditionalTranslatedValue = useConditionalTranslation(
    (cell.getValue() as string) ?? '',
    cell.column.columnDef.meta?.translate
  );

  const tooltipClasses = useTooltipStyles({
    isTable: cell.column.id === ATTRIBUTES_COLUMN_NAME
  });

  const isGuessedClassStyles = useIsGuessedStyles();

  const isFileExistsInCart = useMemo(() => {
    const fileId = (cell.row.original as any)?.fileId;
    return filesInCart.some(inCart => inCart.id === fileId);
  }, [filesInCart, cell.row.original]);

  const handleRightClick = (event: any) => {
    event.preventDefault();
    setCellDialogOpen(true);
  };

  const extractPlainText = (node: React.ReactNode): string => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(extractPlainText).join(' ');
    if (React.isValidElement(node)) return extractPlainText((node.props as any).children);
    return '';
  };

  // ======= LAYERS: compute once, no hooks inside renderValue =======
  const layers: Layer[] | undefined =
    cell.column.id === LAYERS_COLUMN_NAME ? (cell.row.original as FileRow).layers : undefined;

  const areAllNotAnchored = useMemo(
    () => (layers ? checkAllNotAnchored(layers) : false),
    [layers]
  );

  const allSpatialGuessed = useMemo(
    () => (layers ? checkAllSpatialReferencesIsGuessed(layers) : false),
    [layers]
  );

  const hasAnchorWarn = useMemo(() => (layers ? hasWarning(layers) : false), [layers]);
  const hasGuessedWarn = useMemo(() => (layers ? hasIsGuessedWarning(layers) : false), [layers]);

  const getCellValue = () => {
    switch (cell.column.id) {
      case LINK_COLUMN_NAME: {
        const exploreFileHref = (cell.row.original as FeatureRow)?.featureId
          ? `${ROUTES.VIEW_FILES}/${cell.row.original.fileId}/${
              (cell.row.original as FeatureRow).featureId
            }${coordsURL}`
          : `${ROUTES.VIEW_FILES}/${cell.row.original.fileId}${coordsURL}`;

        return (
          <div style={{ alignItems: 'center' }}>
            <Tooltip title={'חקור קובץ'}>
              <a href={exploreFileHref} target={'_blank'} rel="noreferrer">
                <ZoomIn />
              </a>
            </Tooltip>

            <Tooltip title={'הוסף לסל הקניות'}>
              <AddShoppingCart
                color={isFileExistsInCart ? 'disabled' : 'primary'}
                onClick={() => addToCart(cell.row.original.fileId)}
              />
            </Tooltip>
          </div>
        );
      }

      case LAYERS_COLUMN_NAME: {
        if (!layers) return null;

        return (
          <div>
            {hasAnchorWarn && (
              <Tooltip
                title={areAllNotAnchored ? 'קובץ לא מעוגן' : 'חלק מהשכבות לא מעוגנות'}
              >
                <WarningRounded
                  className={
                    areAllNotAnchored
                      ? isGuessedClassStyles.warningIcon
                      : isGuessedClassStyles.partialWarningIcon
                  }
                />
              </Tooltip>
            )}

            {hasGuessedWarn && (
              <Tooltip
                title={
                  allSpatialGuessed
                    ? 'מערכת היחוס של הקובץ משוערת'
                    : 'חלק מהשכבות משוערות'
                }
              >
                <NotListedLocation
                  className={
                    allSpatialGuessed
                      ? isGuessedClassStyles.isGuessedWarningIcon
                      : isGuessedClassStyles.partialIsGuessedWarningIcon
                  }
                />
              </Tooltip>
            )}

            {!hasAnchorWarn && !hasGuessedWarn && (
              <Tooltip title={'קובץ מעוגן'}>
                <LocationOn className={isGuessedClassStyles.isAnchorIcon} />
              </Tooltip>
            )}
          </div>
        );
      }

      default:
        return conditionalTranslatedValue;
    }
  };

  const toolTipValue = useMemo(() => {
    switch (cell.column.id) {
      case ATTRIBUTES_COLUMN_NAME: {
        // still eager-parsed like your original (fastest is to make this lazy on hover)
        const tableData: FeatureAttributeValue[] = JSON.parse(conditionalTranslatedValue);
        return (
          <table style={{ width: 'fit-content' }}>
            <tbody>
              {tableData.map((tdValue: FeatureAttributeValue) => (
                <AttrTableRow key={tdValue.key} prop={tdValue.key} value={tdValue.value} />
              ))}
            </tbody>
          </table>
        );
      }
      default:
        return conditionalTranslatedValue;
    }
  }, [conditionalTranslatedValue, cell.column.id]);

  const toolTipText: string =
    typeof toolTipValue === 'string' ? toolTipValue : extractPlainText(toolTipValue);

  // Avoid wrapping LINK/LAYERS with an *extra* Tooltip (they already contain tooltips inside)
  const useOuterTooltip =
    cell.column.id === ATTRIBUTES_COLUMN_NAME &&
    cell.column.id !== LINK_COLUMN_NAME &&
    cell.column.id !== LAYERS_COLUMN_NAME;

  const content = (
    <div
      style={{
        direction: cell.column.columnDef.meta?.direction ?? 'ltr',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }}
    >
      {flexRender(cell.column.columnDef.cell, {
        ...cell.getContext(),
        renderValue: getCellValue
      })}
    </div>
  );

  return (
    <TableCell
      key={cell.id}
      onContextMenu={handleRightClick}
      style={{
        display: 'flex',
        width: `calc(var(--col-${cell.column.id}-size))`,
        justifyContent: 'center',
        willChange: 'transform'
      }}
    >
      {useOuterTooltip ? (
        <Tooltip
          title={toolTipValue}
          arrow={true}
          disableFocusListener={true}
          classes={tooltipClasses}
        >
          {content}
        </Tooltip>
      ) : (
        content
      )}

      <CellValueDialog
        value={toolTipText}
        isOpen={cellDialogOpen}
        handleClose={() => setCellDialogOpen(false)}
        keyName={cell.column.id}
      />

      <div>
        {cell.getIsGrouped() ? (
          <button
            onClick={cell.row.getToggleExpandedHandler()}
            style={{
              cursor: cell.row.getCanExpand() ? 'pointer' : 'normal',
              background: 'none',
              border: 'none',
              paddingTop: '0.1px'
            }}
          >
            {cell.row.getIsExpanded() ? <KeyboardArrowDown /> : <KeyboardArrowLeft />}
          </button>
        ) : null}
      </div>
    </TableCell>
  );
};

interface AttrTableRowProps {
  prop: string;
  value: string;
}

const AttrTableRow = ({ prop, value }: AttrTableRowProps): JSX.Element => {
  const translation = useTranslation(value);
  return (
    <tr>
      <td align={'left'} style={{ paddingLeft: '8px' }}>
        {translation}
      </td>
      <td align={'left'} style={{ borderRight: '2px solid' }}>
        {prop}
      </td>
    </tr>
  );
};