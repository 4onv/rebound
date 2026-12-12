chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() =>
    chrome.contextMenus.create({
      id: 'collect',
      title: 'Add selection to Rebound',
      contexts: ['selection'],
    }),
  )
})
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'collect' || !tab?.id) return
  chrome.sidePanel.open({ windowId: tab.windowId })
  chrome.storage.session.set({ capture: info.selectionText.slice(0, 16000) })
})
