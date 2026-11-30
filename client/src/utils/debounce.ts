
interface Idebounce {
    debounceSync: () => void,
    flushSync: () => void,
    cancelSync: () => void,
}

export default function debounce(cb: () => void, delay: number): Idebounce {
    let timerId: ReturnType<typeof setTimeout> | null = null

    const cancelSync = () => {
        if (timerId) clearTimeout(timerId)
        timerId = null
    }

    const debounceSync = () => {
        cancelSync()
        timerId = setTimeout(flushSync, delay)
    }

    const flushSync = () => {
        if (!timerId) return
        cancelSync()
        cb()
    }


    return { debounceSync, flushSync, cancelSync }
}