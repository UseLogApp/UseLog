import test from 'node:test'
import assert from 'node:assert/strict'
import { describeDays, nextFire, parsePayload } from '../src/schedule.js'

const utc = iso => Date.parse(iso)
const iso = seconds => new Date(seconds * 1000).toISOString()

test('parsePayload: корректные настройки', () => {
  assert.deepEqual(parsePayload('r_2100_1111111_Europe--Moscow'), { time: '21:00', days: '1111111', tz: 'Europe/Moscow' })
  assert.deepEqual(parsePayload('r_0905_1010100_America--Argentina--Buenos_Aires'), {
    time: '09:05',
    days: '1010100',
    tz: 'America/Argentina/Buenos_Aires',
  })
})

test('parsePayload: мусор отклоняется', () => {
  for (const bad of ['r_off', 'r_2500_1111111_Europe--Moscow', 'r_2160_1111111_Europe--Moscow', 'r_2100_0000000_Europe--Moscow',
    'r_2100_111_Europe--Moscow', 'r_2100_1111111_Не--Пояс', 'x_2100_1111111_Europe--Moscow']) {
    assert.equal(parsePayload(bad), null, bad)
  }
})

test('nextFire: сегодня вечером, если время ещё не наступило (Москва, UTC+3)', () => {
  assert.equal(iso(nextFire(utc('2026-12-10T09:21:00Z'), '21:00', '1111111', 'Europe/Moscow')), '2026-12-10T18:00:00.000Z')
})

test('nextFire: завтра, если время уже прошло или наступило ровно сейчас', () => {
  assert.equal(iso(nextFire(utc('2026-12-10T18:30:00Z'), '21:00', '1111111', 'Europe/Moscow')), '2026-12-11T18:00:00.000Z')
  assert.equal(iso(nextFire(utc('2026-12-10T18:00:00Z'), '21:00', '1111111', 'Europe/Moscow')), '2026-12-11T18:00:00.000Z')
})

test('nextFire: только понедельник — ближайший понедельник', () => {
  // 10 декабря 2026 — четверг, ближайший понедельник — 14-е
  assert.equal(iso(nextFire(utc('2026-12-10T09:21:00Z'), '09:00', '1000000', 'Europe/Moscow')), '2026-12-14T06:00:00.000Z')
})

test('nextFire: день определяется по местному времени, а не по UTC', () => {
  // 23:30 UTC в четверг — это уже пятница 02:30 в Москве, поэтому «только четверг» — через неделю
  assert.equal(iso(nextFire(utc('2026-12-10T23:30:00Z'), '10:00', '0001000', 'Europe/Moscow')), '2026-12-17T07:00:00.000Z')
})

test('nextFire: переход на летнее время (Нью-Йорк, 8 марта 2026)', () => {
  // До перехода UTC-5, после — UTC-4. 9:00 по местному 8 марта = 13:00 UTC
  assert.equal(iso(nextFire(utc('2026-03-07T20:00:00Z'), '09:00', '1111111', 'America/New_York')), '2026-03-08T13:00:00.000Z')
  // Накануне перехода 9:00 ещё по зимнему времени = 14:00 UTC
  assert.equal(iso(nextFire(utc('2026-03-06T20:00:00Z'), '09:00', '1111111', 'America/New_York')), '2026-03-07T14:00:00.000Z')
})

test('describeDays', () => {
  assert.equal(describeDays('1111111'), 'каждый день')
  assert.equal(describeDays('1010100'), 'по дням: пн, ср, пт')
})
