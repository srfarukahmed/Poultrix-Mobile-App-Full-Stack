# Expo Go PDF export fix

## Apply

1. Close the app's running Expo session.
2. Merge this archive's `frontend` folder into your existing project's `frontend` folder. Replace the matching source files. Both `src/services/pdf.ts` and the new `src/services/nativePdfExport.ts` are required. Keep your existing environment, other source and backend files.
3. From your frontend folder run:

```sh
npx expo start --clear
```

4. Open the project again in Expo Go. Remove any previous broken/empty exported PDF. Export a new PDF, choose an accessible folder, wait for `PDF saved`, then open the new file from the phone's Files application using a PDF reader.

No dependency changes are needed for the supplied SDK 58 project. A package install is not part of this patch.

## Cause and change

The previous Android code created a destination file and then attempted to read the temporary `expo-print` global cache URI via Expo Go's project-scoped FileSystem API. The screenshot shows that read was denied, leaving an empty destination file.

The fix requests Base64 PDF data directly from `Print.printToFileAsync({base64:true})`, checks the PDF signature before creating a destination, and writes those bytes with Base64 encoding to the selected SAF folder. Files explicitly end in `.pdf` with MIME `application/pdf`. A failed write attempts to remove the partial destination and never reports success. Cancelling the folder picker does not create a file. iOS reconstructs the PDF in the project's own cache before sharing. The web exporter is unchanged.

## Verification

Frontend TypeScript and 47 frontend tests passed, including new Android data transfer, invalid output, cancellation, failed-write cleanup and iOS sharing tests. Android/iOS/web exports compiled successfully. Native tests substitute the Expo APIs; a physical Expo Go device was not available for verifying native printing or opening a saved file. Re-export and open a newly generated PDF on your phone to verify the device behavior. The tests do not repair already downloaded empty PDFs.

See Expo's supported Base64 option: https://docs.expo.dev/versions/v58.0.0/sdk/print/
