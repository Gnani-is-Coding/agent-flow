import { io } from "socket.io-client"

// const socket = io("http://localhost:4000")

// socket.on("connect", () => {
//     console.log("tesitng this out.")
//     socket.emit("hello", "gnani")
// })

//  socket.on("welcome", (message: string) => {
//       console.log("server says:", message)
//   })

const socket = io("http://localhost:4000", { auth: { token: process.argv[3] } })

socket.on("connect_error", (error) => {
    console.log("refused:", error.message)
})