Pod::Spec.new do |s|
  s.name           = 'DocRender'
  s.version        = '1.0.0'
  s.summary        = 'PDF page rendering and Word to PDF conversion'
  s.author         = 'Easy Doc'
  s.homepage       = 'https://localhost'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
