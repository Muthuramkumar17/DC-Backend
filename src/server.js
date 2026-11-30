require("dotenv").config();

const app = require("./app.js");
const connectDB = require("./config/db.js");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(
        `🚀 Server Running On Port ${PORT}`
      );
    });
  } catch (error) {
    console.error(
      `❌ Server Startup Failed : ${error.message}`
    );

    process.exit(1);
  }
};

startServer();