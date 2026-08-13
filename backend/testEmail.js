require("dotenv").config();

const transporter = require("./config/email");

async function sendEmail() {
  try {
    const info = await transporter.sendMail({
      from: `"OGuru Tuition System" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      subject: "Test Email",
      html: `
        <h2>🎉 Email Working!</h2>
        <p>This email was sent from your MERN project.</p>
      `,
    });

    console.log("Email Sent Successfully!");
    console.log(info.messageId);
  } catch (err) {
    console.log(err);
  }
}

sendEmail();