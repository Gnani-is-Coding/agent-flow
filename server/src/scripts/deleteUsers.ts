import { prisma } from "../config/db.js"

// test cleanup: deletes every user whose email starts with the given prefix (their workflows and runs cascade)
const prefix = process.argv[2]
if (!prefix || prefix.length < 4) throw new Error("Pass an email prefix of at least 4 characters")

const { count } = await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } })
process.stdout.write(`Deleted ${count} test user(s) with prefix "${prefix}"\n`)
await prisma.$disconnect()
