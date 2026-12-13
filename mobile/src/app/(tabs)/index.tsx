import { useState } from 'react';
import { View } from 'react-native';
import { RecordList } from '../../components/ui/record-list';
import { Action } from '../../components/ui/elements';
import { Select } from '../../components/ui/select';
import { ListingCard } from '../../features/catalog/components/listing-card';
import { useLocale } from '../../lib/query/provider';
import { countryOptions } from '../../i18n/locations';
import type { Listing } from '../../lib/api/types';
export default function Discover() {
  const { locale, t } = useLocale();
  const [country, setCountry] = useState(''),
    [funding, setFunding] = useState(''),
    [degree, setDegree] = useState(''),
    [show, setShow] = useState(false);
  const params = new URLSearchParams({ locale, pageSize: '12' });
  if (country) params.set('country', country);
  if (funding) params.set('funding', funding);
  if (degree) params.set('degree', degree);
  return (
    <RecordList<Listing>
      title={t.title}
      intro={t.intro}
      icon="school-outline"
      path={'/scholarships?' + params}
      privateData={false}
      search
      statuses={Object.entries(t.status).map(([value, label]) => ({ value, label }))}
      idOf={(x) => x.id}
      renderItem={(item) => <ListingCard item={item} />}
      header={
        <View style={{ gap: 12 }}>
          <Action label={t.filters} outline icon="options-outline" onPress={() => setShow(!show)} />
          {show && (
            <>
              <Select
                label={t.country.replace(' code', '')}
                value={country}
                options={[{ value: '', label: t.all }, ...countryOptions(locale)]}
                onChange={(x) => setCountry(String(x))}
              />
              <Select
                label={t.filters}
                value={funding}
                options={[
                  { value: '', label: t.all },
                  ...Object.entries(t.funding).map(([value, label]) => ({ value, label })),
                ]}
                onChange={(x) => setFunding(String(x))}
              />
              <Select
                label={t.filters}
                value={degree}
                options={[
                  { value: '', label: t.all },
                  ...Object.entries(t.degrees).map(([value, label]) => ({ value, label })),
                ]}
                onChange={(x) => setDegree(String(x))}
              />
            </>
          )}
        </View>
      }
    />
  );
}
