const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");
const userRoutes = require("./routes/userRoutes");
const chatRoutes = require("./routes/chatRoutes");
const messageRoutes = require("./routes/messageRoutes");
const { notFound, errorHandler } = require("./middlewares/errorMiddleware");
const path = require("path");

dotenv.config();
connectDB();

const app = express();
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/user", userRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/message", messageRoutes);



// Error handlers
app.use(notFound);
app.use(errorHandler);

// Start server FIRST
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () =>
  console.log(`Server running on port ${PORT}`)
);

// NOW attach socket.io AFTER server is created
const io = require("socket.io")(server, {
  pingTimeout: 60000,
  cors: {
    origin: "*",
  },
});

// Socket Events
io.on("connection", (socket) => {
  console.log("🟢 Client connected to socket.io");

  socket.on("setup", (userData) => {
    if (!userData || !userData._id) {
      console.log("❌ Invalid userData in setup");
      return;
    }

    socket.join(userData._id);
    socket.emit("connected");
    console.log("📌 User joined personal room:", userData._id);
  });

  socket.on("join chat", (room) => {
    socket.join(room);
    console.log("📌 User joined chat room:", room);
  });

  socket.on("typing", (room) => socket.in(room).emit("typing"));
  socket.on("stop typing", (room) => socket.in(room).emit("stop typing"));

  socket.on("new message", (messageData) => {
    let chat = messageData.chat;
    if (!chat || !chat.users) return;

    chat.users.forEach((user) => {
      if (user._id === messageData.sender._id) return;
      socket.in(user._id).emit("message received", messageData);
    });
  });

  socket.off("setup", () => {
    console.log("🔴 User disconnected");
  });
});
