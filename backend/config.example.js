// Firebase Admin SDK Configuration
// Copy this file as config.js and add your Firebase service account credentials

module.exports = {
  firebaseConfig: {
    apiKey: "YOUR_API_KEY",
    authDomain: "azam-portfolio.firebaseapp.com",
    projectId: "azam-portfolio",
    storageBucket: "azam-portfolio.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
  },
  
  // Service Account (from Firebase Console → Project Settings → Service Accounts)
  // Generate new private key and paste the JSON here
  serviceAccount: {
    type: "service_account",
    project_id: "azam-portfolio",
    private_key_id: "YOUR_PRIVATE_KEY_ID",
    private_key: "-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY\n-----END PRIVATE KEY-----\n",
    client_email: "firebase-adminsdk@azam-portfolio.iam.gserviceaccount.com",
    client_id: "YOUR_CLIENT_ID",
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url: "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk@azam-portfolio.iam.gserviceaccount.com",
    client_x509_cert_url: "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk%40azam-portfolio.iam.gserviceaccount.com"
  }
};
