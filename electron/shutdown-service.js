class ShutdownService {
  constructor({ execute, initialState = null, isNoPlanError = () => false, now = Date.now }) {
    this.execute = execute
    this.isNoPlanError = isNoPlanError
    this.now = now
    this.active = false
    this.durationMinutes = 60
    this.deadlineAt = null
    this.operationQueue = Promise.resolve()

    if (initialState?.active === true && Number.isInteger(initialState.durationMinutes) && initialState.durationMinutes >= 1 && initialState.durationMinutes <= 1440 && Number.isFinite(initialState.deadlineAt) && initialState.deadlineAt > this.now()) {
      this.active = true
      this.durationMinutes = initialState.durationMinutes
      this.deadlineAt = initialState.deadlineAt
    }
  }

  schedule(minutes) {
    return this.runExclusive(async () => {
      this.validateMinutes(minutes)

      try {
        await this.execute('shutdown.exe', ['/a'])
      } catch (error) {
        if (!this.isNoPlanError(error)) throw error
      }

      this.active = false
      this.deadlineAt = null
      this.durationMinutes = minutes
      await this.execute('shutdown.exe', ['/s', '/t', String(minutes * 60)])
      this.active = true
      this.deadlineAt = this.now() + minutes * 60_000
      return this.getState()
    })
  }

  cancel() {
    return this.runExclusive(async () => {
      try {
        await this.execute('shutdown.exe', ['/a'])
      } catch (error) {
        if (!this.isNoPlanError(error)) throw error
      }

      this.active = false
      this.deadlineAt = null
      return this.getState()
    })
  }

  getState() {
    if (this.active && this.deadlineAt <= this.now()) {
      this.active = false
      this.deadlineAt = null
    }

    return {
      active: this.active,
      durationMinutes: this.durationMinutes,
      deadlineAt: this.deadlineAt,
      remainingMs: this.active ? Math.max(0, this.deadlineAt - this.now()) : 0
    }
  }

  runExclusive(operation) {
    const result = this.operationQueue.then(operation, operation)
    this.operationQueue = result.catch(() => {})
    return result
  }

  validateMinutes(minutes) {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      throw new RangeError('关机时长必须是 1 到 1440 之间的整数分钟')
    }
  }
}

module.exports = { ShutdownService }
