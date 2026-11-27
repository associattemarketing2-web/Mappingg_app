import { normalizePin } from '@/services/publicData';
import type { Pin } from '@/types/models';
import { cardGreen, pinGreen, textGreen } from '../green';
import { iconFor, SHORT_LABEL } from '@/components/panel/panelTabs';
import { offeringText, projectFaqs, publicFacts } from '../projectMeta';
import { bhkSizes, configLabel, unitKinds, withSqft } from '../unitKinds';

// Website changes of 17–26 Nov 2026, ported to the app. Expected values are the
// website's own test cases (tests/unit-kinds.test.ts) where one exists.

const labels = (c: string) => unitKinds(c).map((k) => k.label);

describe('unit types (website: lib/home/finder.ts unitKinds)', () => {
  it('reads non-BHK unit types', () => {
    expect(labels('3 BHK / 4 BHK / Penthouse')).toEqual(['Penthouse']);
    expect(labels('Villas & Row Houses')).toEqual(['Villa', 'Row House']);
    expect(labels('Office spaces, Shops, Showrooms')).toEqual(['Office', 'Shop', 'Showroom']);
    expect(labels('Co-working / Warehouse')).toEqual(['Co-working', 'Warehouse']);
    expect(labels('2 BHK, 3 BHK')).toEqual([]);
    expect(labels('')).toEqual([]);
  });
  it('keeps any other keyword as typed', () => {
    expect(labels('2 BHK / 3 BHK / Jodi')).toEqual(['Jodi']);
    expect(labels('3 BHK Jodi flats, 4 BHK')).toEqual(['Jodi Flats']);
    expect(labels('Sky Villa / Simplex / Garden Flat')).toEqual(['Villa', 'Sky Villa', 'Simplex', 'Garden Flat']);
    expect(labels('2 BHK, 3 BHK & EWS')).toEqual(['EWS']);
  });
  it('ignores sizes, prices, filler and status notes', () => {
    expect(labels('2 BHK flats and 3 BHK apartments')).toEqual([]);
    expect(labels('Luxury Penthouse / Office spaces')).toEqual(['Penthouse', 'Office']);
    expect(labels('2 BHK - 1,050 sq ft / ₹ 1.2 Cr onwards')).toEqual([]);
    expect(labels('3 BHK / New Launch / Phase 2 / Tower A')).toEqual([]);
    expect(labels('3 BHK / 3 BHK + Study')).toEqual([]);
    expect(labels('Only for Leasing')).toEqual([]);
    expect(labels('Studio Appartment')).toEqual(['Studio']);
    expect(labels('Villas (Bareshell)')).toEqual(['Villa']);
    expect(labels('4 BHK independent floors / NA Plots')).toEqual(['Plot', 'Independent Floors', 'NA Plots']);
  });
  it('card label = BHK sizes + other unit types', () => {
    expect(bhkSizes('3 BHK / 4 BHK / Penthouse')).toEqual([3, 4]);
    expect(configLabel('3 BHK / 4 BHK / Penthouse')).toBe('3, 4 BHK · Penthouse');
    expect(configLabel('Office / Shop')).toBe('Office · Shop');
    expect(configLabel('2 BHK')).toBe('2 BHK');
    expect(configLabel('2 BHK / 3 BHK / Jodi')).toBe('2, 3 BHK · Jodi');
  });
});

describe('FAQ names penthouses, villas and offices (website: offeringText)', () => {
  const pin = (configuration: string, title: string): Pin =>
    normalizePin({ id: 'p', number: 9, lat: 18.5, lng: 73.9, title, type: 'Residential', status: 'construction', configuration })!;
  it('matches the website text', () => {
    expect(offeringText('3 BHK / 4 BHK / Penthouse')).toBe('3 and 4 BHK homes and penthouses');
    expect(offeringText('2 BHK / 3 BHK / Jodi')).toBe('2 and 3 BHK homes and Jodi');
    const office = projectFaqs(publicFacts(pin('Office / Shop', 'Biz Park')), 'Baner', 'Pune').find((f) => /configurations/.test(f.q));
    expect(office?.a).toBe('Biz Park offers office spaces and shops (Office / Shop).');
  });
});

describe('area unit (website: lib/area.ts withSqft)', () => {
  it('adds sq.ft only when no unit is named', () => {
    expect(withSqft('1166 – 2345')).toBe('1166 – 2345 sq.ft');
    expect(withSqft('1166 – 2345 sq ft')).toBe('1166 – 2345 sq ft');
    expect(withSqft('1200sqft')).toBe('1200sqft');
    expect(withSqft('2 acres')).toBe('2 acres');
    expect(withSqft('On request')).toBe('On request');
    expect(withSqft(950)).toBe('950 sq.ft');
    expect(withSqft('')).toBe('');
  });
});

describe('green certification on the map card (website: cardGreen)', () => {
  const base = { number: 937, description: '', keyUsp: '', whatsAvailable: '', customFields: [] as Pin['customFields'] };
  it('reads a public custom field first', () => {
    expect(pinGreen({ customFields: [{ id: '1', label: 'IGBC Certified', value: 'Yes', visible: true }] })).toBe('IGBC Certified');
    expect(pinGreen({ customFields: [{ id: '1', label: 'Green building', value: 'LEED Gold', visible: true }] })).toBe('LEED Gold');
    expect(pinGreen({ customFields: [{ id: '1', label: 'IGBC', value: 'Yes', visible: false }] })).toBe('');
  });
  it('then the project text', () => {
    expect(textGreen('Pre-certified IGBC gold rated towers')).toBe('IGBC Gold Certified');
    expect(textGreen('EDGE certified homes')).toBe('EDGE Certified');
    expect(textGreen('Edge of the city')).toBe('');
  });
  it('then the Projects Intake record from /api/map/green', () => {
    expect(cardGreen(base, { '937': 'IGBC certified · Gold rating' })).toBe('IGBC certified · Gold rating');
    expect(cardGreen(base, null)).toBe('');
    expect(cardGreen({ ...base, keyUsp: 'GRIHA platinum' }, { '937': 'x' })).toBe('GRIHA Platinum Certified');
  });
});

describe('new website panel tabs get their own icons', () => {
  it('HR, events, WhatsApp inbox, subscriptions', () => {
    expect(iconFor('HR & Attendance').on).toBe('time');
    expect(iconFor('My Attendance').on).toBe('time');
    expect(iconFor('Event registrations').on).toBe('ticket');
    expect(iconFor('WhatsApp Inbox').on).toBe('chatbox-ellipses');
    expect(iconFor('Subscriptions').on).toBe('card');
    expect(SHORT_LABEL['HR & Attendance']).toBe('HR');
  });
});
