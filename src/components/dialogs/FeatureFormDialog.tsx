import React, { useRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { DialogFooter, DialogHeader, DialogShell } from './Dialog';
import { FEATURE_ICONS } from '../ui/featureIcons';
import {
  FEATURE_COLORS,
  FEATURE_TYPE_META,
  MAX_FEATURE_DESCRIPTION_LENGTH,
  type FeatureType,
} from '../../domain/feature';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { colors, fonts, radii } from '../../theme/tokens';

const MAX_NAME_LENGTH = 60;

export interface FeatureFormValues {
  name: string;
  description: string;
}

export type FeatureFormField = 'name' | 'description';

interface FeatureFormDialogProps {
  /** create: opened after drawing, before the object is saved. edit: opened from object detail. */
  mode: 'create' | 'edit';
  type: FeatureType;
  initialName: string;
  initialDescription?: string;
  /** One line of context under the title, e.g. "3 titik · panjang 1,24 km". */
  summary?: string;
  /** Which field should receive focus first. Defaults to the name field. */
  initialFocus?: FeatureFormField;
  onClose: () => void;
  onSubmit: (values: FeatureFormValues) => Promise<void>;
}

/**
 * One form for naming a new object and noting what it is, and for editing the
 * same two fields later. The description is always optional; the name keeps
 * its automatic default unless the user changes it.
 */
export function FeatureFormDialog({
  mode,
  type,
  initialName,
  initialDescription = '',
  summary,
  initialFocus,
  onClose,
  onSubmit,
}: FeatureFormDialogProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [focused, setFocused] = useState<FeatureFormField | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const descriptionRef = useRef<TextInputInstance>(null);

  const isCreate = mode === 'create';
  const meta = FEATURE_TYPE_META[type];
  const palette = FEATURE_COLORS[meta.defaultColor];
  const focusDescription = initialFocus === 'description';
  const atLimit = description.length >= MAX_FEATURE_DESCRIPTION_LENGTH;

  useEscapeKey(!saving, onClose);

  const handleSubmit = async () => {
    if (saving) return;
    const cleanName = name.trim().replace(/\s+/g, ' ');

    if (!cleanName) {
      setNameError('Nama objek tidak boleh kosong.');
      return;
    }

    const cleanDescription = description.trim();
    if (
      !isCreate &&
      cleanName === initialName &&
      cleanDescription === initialDescription.trim()
    ) {
      onClose();
      return;
    }

    setSaving(true);
    setNameError(null);
    setSubmitError(null);
    try {
      await onSubmit({ name: cleanName, description: cleanDescription });
      onClose();
    } catch (cause) {
      setSubmitError(
        cause instanceof Error
          ? cause.message
          : 'Gagal menyimpan objek. Coba lagi sebentar.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogShell
      variant="center"
      maxWidth={460}
      onClose={onClose}
      closeDisabled={saving}
      testID="feature-form-dialog"
    >
      <DialogHeader
        title={isCreate ? `Simpan ${meta.label.toLowerCase()}` : 'Ubah objek'}
        icon={
          <MaterialCommunityIcons
            name={FEATURE_ICONS[type]}
            size={18}
            color={palette.hex}
          />
        }
        iconBackground={palette.soft}
        onClose={onClose}
        closeDisabled={saving}
      />
      <View style={styles.body}>
        {summary ? (
          <View style={styles.summaryRow}>
            <View
              style={[styles.summaryDot, { backgroundColor: palette.hex }]}
            />
            <AppText
              variant="caption"
              color={colors.muted}
              style={styles.summaryText}
            >
              {summary}
            </AppText>
          </View>
        ) : null}

        <View style={styles.field}>
          <AppText variant="bodyMedium" color={colors.inkSoft}>
            Nama objek
          </AppText>
          <TextInput
            accessibilityLabel="Nama objek"
            value={name}
            onChangeText={(value) => {
              setName(value);
              if (nameError) setNameError(null);
              if (submitError) setSubmitError(null);
            }}
            onFocus={() => setFocused('name')}
            onBlur={() => setFocused((field) => (field === 'name' ? null : field))}
            onSubmitEditing={() => descriptionRef.current?.focus()}
            autoFocus={!focusDescription}
            selectTextOnFocus={isCreate}
            maxLength={MAX_NAME_LENGTH}
            editable={!saving}
            returnKeyType="next"
            placeholder="Contoh: Pos Pantau Utara"
            placeholderTextColor={colors.faint}
            testID="feature-name-input"
            style={[
              styles.input,
              focused === 'name' && styles.inputFocused,
              nameError && styles.inputError,
            ]}
          />
          {nameError ? (
            <AppText
              variant="caption"
              color={colors.danger}
              style={styles.errorText}
              testID="feature-name-error"
            >
              {nameError}
            </AppText>
          ) : null}
        </View>

        <View style={styles.field}>
          <View style={styles.labelRow}>
            <AppText variant="bodyMedium" color={colors.inkSoft}>
              Keterangan
            </AppText>
            <AppText variant="tiny" color={colors.muted}>
              opsional
            </AppText>
          </View>
          <TextInput
            ref={descriptionRef}
            accessibilityLabel="Keterangan objek, opsional"
            value={description}
            onChangeText={(value) => {
              setDescription(value);
              if (submitError) setSubmitError(null);
            }}
            onFocus={() => setFocused('description')}
            onBlur={() =>
              setFocused((field) => (field === 'description' ? null : field))
            }
            autoFocus={focusDescription}
            multiline
            maxLength={MAX_FEATURE_DESCRIPTION_LENGTH}
            editable={!saving}
            placeholder="Tulis catatan singkat tentang objek ini…"
            placeholderTextColor={colors.faint}
            testID="feature-description-input"
            style={[
              styles.input,
              styles.textarea,
              focused === 'description' && styles.inputFocused,
            ]}
          />
          <View style={styles.descriptionMeta}>
            <AppText
              variant="tiny"
              color={submitError ? colors.danger : colors.muted}
              style={styles.descriptionHint}
              testID={submitError ? 'feature-form-error' : undefined}
            >
              {submitError ?? 'Boleh dikosongkan.'}
            </AppText>
            <AppText
              variant="tiny"
              color={atLimit ? colors.warning : colors.faint}
            >
              {description.length}/{MAX_FEATURE_DESCRIPTION_LENGTH}
            </AppText>
          </View>
        </View>
      </View>
      <DialogFooter>
        <Button
          label={isCreate ? 'Kembali' : 'Batal'}
          variant="secondary"
          onPress={onClose}
          disabled={saving}
          style={styles.footerButton}
          testID="feature-form-cancel"
        />
        <Button
          label={isCreate ? 'Simpan' : 'Simpan perubahan'}
          variant="primary"
          onPress={() => {
            void handleSubmit();
          }}
          loading={saving}
          style={[styles.footerButton, styles.submitButton]}
          testID="feature-form-submit"
        />
      </DialogFooter>
    </DialogShell>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: 20,
    paddingBottom: 2,
    gap: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -4,
  },
  summaryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  summaryText: {
    flex: 1,
    minWidth: 0,
  },
  field: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    outlineWidth: 0,
  },
  textarea: {
    minHeight: 96,
    maxHeight: 168,
    textAlignVertical: 'top',
    fontFamily: fonts.regular,
    lineHeight: 21,
  },
  inputFocused: {
    borderColor: colors.forest,
    backgroundColor: colors.surface,
  },
  inputError: {
    borderColor: colors.danger,
  },
  errorText: {
    lineHeight: 16.5,
  },
  descriptionMeta: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  descriptionHint: {
    flex: 1,
    minWidth: 0,
    lineHeight: 15,
  },
  footerButton: {
    flex: 1,
  },
  submitButton: {
    flex: 1.25,
  },
});
