// Mes lieux : ajouter, modifier, supprimer.
import { Alert, Pressable, ScrollView, Text } from 'react-native';
import { t } from '../src/i18n';
import { openPicker } from '../src/pick';
import { placeIcon, removePlace, SavedPlace, useSavedPlaces } from '../src/places';
import { colors, type } from '../src/theme';
import Icon from '../src/ui/Icon';
import { Button, Group, Row } from '../src/ui/kit';

export default function MyPlaces() {
  const list = useSavedPlaces();
  const remove = (s: SavedPlace) =>
    Alert.alert(t('Supprimer {nom} ?', { nom: s.name }), undefined, [
      { text: t('Annuler'), style: 'cancel' },
      { text: t('Supprimer'), style: 'destructive', onPress: () => { removePlace(s.id).catch(() => {}); } },
    ]);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 40 }}>
      <Text style={type.muted}>{t('Maison, travail, école… Tes lieux apparaissent en premier dans la recherche et dans tes trajets.')}</Text>
      {list.length > 0 && (
        <Group>
          {list.map((s) => (
            <Row
              key={s.id}
              icon={placeIcon(s.kind)}
              title={s.name}
              subtitle={[s.label, s.detail].filter(Boolean).join(', ')}
              onPress={() => openPicker({ title: t('Modifier le lieu'), save: true, edit: s })}
              right={<Pressable onPress={() => remove(s)} hitSlop={14} accessibilityLabel={t('Supprimer {nom} ?', { nom: s.name })}><Icon name="trash" size={18} color={colors.danger} /></Pressable>}
            />
          ))}
        </Group>
      )}
      <Button title={t('Ajouter un lieu')} icon="plus" onPress={() => openPicker({ title: t('Nouveau lieu'), save: true })} />
      <Text style={type.caption}>{t('Tes lieux restent sur ce téléphone. Ils ne sont pas envoyés à Sérénité.')}</Text>
    </ScrollView>
  );
}
