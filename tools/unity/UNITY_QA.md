# Windows code integrity blocks Unity.ILPP.Runner on blank Universal 3D import

Unity 6000.7.1f1, Windows 11 Home Single Language x64 build 26300, Smart App Control enabled.

## Steps to reproduce

1. Use an activated Editor and the bundled blank Universal 3D template.
2. Create a separate local project without any game code or custom packages.
3. Run the Editor with `-batchmode -nographics -quit -projectPath "<project>" -logFile "<log>"`.
4. Check the Editor log and Microsoft-Windows-CodeIntegrity/Operational events.

## Expected

The blank project imports and the Editor exits successfully.

## Observed

The Editor exits with code 1 after retries to reach the IL Post Processor.
Event 3077 records Unity.ILPP.Runner.exe failing to load the adjacent Google.Protobuf.dll.
PowerShell reports Authenticode status NotSigned for this file in both Hub and standalone
installations. SHA-256 is `E001F890F9F27E34D8F2DB1E356A86A15E6AEE0BA84DAEF4AD736366ACA486E9`.
Separate events report blocked Burst JIT libraries. No C# compiler errors were observed.

Is a signed build of the ILPP dependency available, and is the Burst JIT issue tracked separately?
