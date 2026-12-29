"use strict";

var React = require('react');
var createReactClass = require('create-react-class');
var PropTypes = require('prop-types');
var Col = require('react-bootstrap').Col;
var Row = require('react-bootstrap').Row;
var Modal = require('react-bootstrap').Modal;
var Button = require('react-bootstrap').Button;

var Form = require('react-bootstrap').Form;
var FormControl = require('react-bootstrap').FormControl;
var FormGroup = require('react-bootstrap').FormGroup;
var ControlLabel = require('react-bootstrap').ControlLabel;
var Switch = require('react-bootstrap-switch');

var Blink1SerialOption = require('./blink1SerialOption');

var targetHints = {
    ping: 'host, e.g. 192.168.1.1 or example.com',
    tcp:  'host:port, e.g. example.com:22',
    http: 'URL, e.g. https://example.com/',
};

var NetHealthForm = createReactClass({
    propTypes: {
        rule: PropTypes.object.isRequired,
        allowMultiBlink1: PropTypes.bool,
        patterns: PropTypes.array,
        onSave: PropTypes.func,
        onCancel: PropTypes.func,
        onDelete: PropTypes.func,
        onCopy: PropTypes.func
    },
    getInitialState: function() {
        return {};
    },

    componentWillReceiveProps: function(nextProps) {
        var rule = nextProps.rule;
        this.setState({
            type: 'nethealth',
            enabled: rule.enabled || false,
            name: rule.name || 'new rule',
            checkType: rule.checkType || 'http',
            target: rule.target || '',
            intervalSecs: rule.intervalSecs || 60,
            timeoutSecs: rule.timeoutSecs || 5,
            actionType: 'play-pattern',
            patternId: rule.patternId || (nextProps.patterns.length ? nextProps.patterns[0].id : '') || '',
            upPatternId: rule.upPatternId || '',
            blink1Id: rule.blink1Id || "0",
            errormsg: '',
            testOutput: null,
            testError: null,
            testing: false,
         });
    },

    handleTest: async function() {
        this.setState({testing: true, testOutput: null, testError: null});
        try {
            var result = await window.electronAPI.netHealthService.test({
                checkType:   this.state.checkType,
                target:      this.state.target,
                timeoutSecs: this.state.timeoutSecs,
            });
            if( result.error ) {
                this.setState({testing: false, testError: result.error});
            } else {
                this.setState({testing: false, testOutput: result.output});
            }
        } catch(e) {
            this.setState({testing: false, testError: e.message});
        }
    },
    handleClose: function() {
        var target = this.state.target.trim();
        if( !target ) {
            this.setState({errormsg: 'Must enter a ' + targetHints[this.state.checkType].split(',')[0]});
            return;
        }
        if( this.state.checkType === 'tcp' && !/:\d+$/.test(target) ) {
            this.setState({errormsg: 'Must enter host:port'});
            return;
        }
        var rule = Object.assign({}, this.state, { target: target });
        delete rule.errormsg;
        delete rule.testOutput;
        delete rule.testError;
        delete rule.testing;
        this.props.onSave(rule);
    },
    handleBlink1SerialChange: function(blink1Id) {
        this.setState({blink1Id: blink1Id});
    },
    handleInputChange: function(event) {
        var target = event.target;
        var value = target.type === 'checkbox' ? target.checked : target.value;
        var name = target.name;
        this.setState({ [name]: value, testOutput: null, testError: null });
    },

    render: function() {
        var self = this;

        var createPatternOption = function(item, idx) {
          return ( <option key={idx} value={item.id}>{item.name}</option> );
        };

        return (
            <div>
                <Modal show={this.props.show} onHide={this.props.onCancel} >
                    <Modal.Header>
                        <Modal.Title>Network Health Settings</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <p style={{color: "#f00"}}>{this.state.errormsg}</p>
                        <Form horizontal >
                          <FormGroup controlId="formName" title="Name of the rule">
                            <Col sm={3} componentClass={ControlLabel}> Rule Name  </Col>
                            <Col sm={8}>
                                <FormControl type="text" placeholder="Name of rule"
                                    name="name" value={this.state.name} onChange={this.handleInputChange} />
                            </Col>
                          </FormGroup>

                          <FormGroup controlId="formCheckType">
                            <Col sm={3} componentClass={ControlLabel}> Check </Col>
                            <Col sm={4}>
                                <FormControl componentClass="select"
                                    name="checkType" value={this.state.checkType} onChange={this.handleInputChange} >
                                    <option value="http">HTTP / HTTPS</option>
                                    <option value="ping">Ping</option>
                                    <option value="tcp">TCP port</option>
                                </FormControl>
                            </Col>
                          </FormGroup>

                          <FormGroup controlId="formTarget">
                            <Col sm={3} componentClass={ControlLabel}> Target </Col>
                            <Col sm={8}>
                                <FormControl type="text" placeholder={targetHints[this.state.checkType]}
                                    name="target" value={this.state.target} onChange={this.handleInputChange} />
                            </Col>
                          </FormGroup>

                          <FormGroup controlId="formIntervalSecs">
                            <Col sm={3} componentClass={ControlLabel}> Check every </Col>
                            <Col sm={2}>
                                <FormControl type="number" min={1}
                                    name="intervalSecs" value={this.state.intervalSecs} onChange={this.handleInputChange} />
                            </Col>
                            <Col sm={2} componentClass={ControlLabel} style={{textAlign:'left'}}> secs </Col>
                          </FormGroup>

                          <FormGroup controlId="formTimeoutSecs">
                            <Col sm={3} componentClass={ControlLabel}> Timeout </Col>
                            <Col sm={2}>
                                <FormControl type="number" min={1}
                                    name="timeoutSecs" value={this.state.timeoutSecs} onChange={this.handleInputChange} />
                            </Col>
                            <Col sm={2} componentClass={ControlLabel} style={{textAlign:'left'}}> secs </Col>
                          </FormGroup>

                          <FormGroup>
                            <Col smOffset={3} sm={6}>
                                <Button bsSize="small" onClick={this.handleTest}
                                    disabled={!this.state.target || this.state.testing}>
                                    {this.state.testing ? 'Testing...' : 'Test'}
                                </Button>
                            </Col>
                          </FormGroup>
                          {(this.state.testOutput !== null || this.state.testError !== null) &&
                              <FormGroup>
                                  <Col smOffset={3} sm={9}>
                                      <pre style={{fontSize:'0.8em', maxHeight:60, overflow:'auto',
                                          background: this.state.testError ? '#fff0f0' : '#f5f5f5',
                                          padding:6, margin:0, whiteSpace:'pre-wrap', wordBreak:'break-all'}}>
                                          {this.state.testError ? 'Down: ' + this.state.testError : 'Up: ' + this.state.testOutput}
                                      </pre>
                                  </Col>
                              </FormGroup>
                          }

                          <FormGroup controlId="formPatternId">
                            <Col sm={3} componentClass={ControlLabel}> Down pattern </Col>
                            <Col sm={8}>
                                <FormControl componentClass="select"
                                    name="patternId" value={this.state.patternId} onChange={this.handleInputChange} >
                                    {this.props.patterns.map( createPatternOption )}
                                </FormControl>
                            </Col>
                          </FormGroup>

                          <FormGroup controlId="formUpPatternId">
                            <Col sm={3} componentClass={ControlLabel}> Up pattern </Col>
                            <Col sm={8}>
                                <FormControl componentClass="select"
                                    name="upPatternId" value={this.state.upPatternId} onChange={this.handleInputChange} >
                                    <option value="">-none-</option>
                                    {this.props.patterns.map( createPatternOption )}
                                </FormControl>
                            </Col>
                          </FormGroup>

                            {!this.props.allowMultiBlink1 ? null :
                                <Blink1SerialOption label="blink(1) to use" defaultText="-use default-"
                                    labelColWidth={3} controlColWidth={4}
                                    serial={this.state.blink1Id} onChange={this.handleBlink1SerialChange}/>}
                        </Form>
                    </Modal.Body>
                    <Modal.Footer>
                        <Row>
                            <Col xs={5}>
                                <Button bsSize="small" bsStyle="danger" onClick={this.props.onDelete} style={{float:'left'}}>Delete</Button>
                                <Button bsSize="small"  onClick={this.props.onCopy} style={{float:'left'}}>Copy</Button>
                          </Col>
                          <Col xs={3}>
                                <Switch bsSize="small" labelText="Enable"
                                    state={this.state.enabled} onChange={function(s){self.setState({enabled:s});}} />
                          </Col>
                          <Col xs={4}>
                                <Button bsSize="small" onClick={this.props.onCancel}>Cancel</Button>
                                <Button bsSize="small" onClick={this.handleClose}>OK</Button>
                          </Col>
                        </Row>
                    </Modal.Footer>
                </Modal>
          </div>
      );
    }
});

module.exports = NetHealthForm;
