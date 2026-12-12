import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { initial, validate, today, type Student } from './engine'
const key = 'rebound.v1'
const mobile = Capacitor.isNativePlatform()
export async function load() {
  const raw = mobile
    ? (await Preferences.get({ key })).value
    : localStorage.getItem(key)
  if (!raw) return initial(true)
  const data = validate(JSON.parse(raw))
  return data.day === today()
    ? data
    : data.demo
      ? initial(true)
      : { ...data, day: today(), budget: 90 }
}
export async function persist(student: Student) {
  const value = JSON.stringify(student)
  if (mobile) await Preferences.set({ key, value })
  else localStorage.setItem(key, value)
}
export async function backup(s: Student) {
  const json = JSON.stringify(s, null, 2)
  const name = 'Rebound-' + today() + '.json'
  if (mobile) {
    const { Filesystem, Directory, Encoding } =
      await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const file = await Filesystem.writeFile({
      directory: Directory.Cache,
      path: name,
      data: json,
      encoding: Encoding.UTF8,
    })
    await Share.share({ title: 'Rebound plan', files: [file.uri] })
  } else {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
}
