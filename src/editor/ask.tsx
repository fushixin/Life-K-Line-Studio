import { Modal, Input } from 'antd'
export function ask(title: string, initial: string) {
  return new Promise<string | null>((resolve) => {
    let value = initial
    const modal = Modal.confirm({
      title,
      icon: null,
      okText: '确定',
      cancelText: '取消',
      content: (
        <Input
          autoFocus
          defaultValue={value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => (value = e.target.value)}
          onPressEnter={() => {
            resolve(value.trim())
            modal.destroy()
          }}
        />
      ),
      onCancel: () => resolve(null),
      onOk: () => resolve(value.trim()),
    })
  })
}
